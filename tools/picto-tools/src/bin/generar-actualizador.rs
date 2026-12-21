/* ============================================================================
   SECCIÓN: ACTUALIZADOR (tools/picto-tools/src/bin/generar-actualizador.rs)
   ---------------------------------------------------------------------------
   Puerto de `tools/generar-actualizador.mjs` (Fase R3): genera `latest.json`,
   el manifiesto que lee el plugin updater de Tauri desde la app.

   Entrada: la carpeta de artefactos de la CI (instaladores + sus `.sig`).
   Salida:  latest.json en la raíz (lo sube el job `actualizador`).

   Formato (ver tauri-plugin-updater → RemoteRelease):
     { "version", "pub_date", "notes", "platforms": { "<os>-<arch>-<tipo>":
         { "signature": "<contenido del .sig>", "url": "<release asset>" } } }

   Claves por `bundle_type` (Installer::name): windows-x86_64-nsis/msi,
   linux-x86_64-appimage/deb/rpm, darwin-aarch64-app. El updater busca
   PRIMERO `{os}-{arch}-{bundle_type}`: así un usuario de .deb recibe el .deb.

   Uso:
     cargo run --release --manifest-path tools/picto-tools/Cargo.toml \
       --bin generar-actualizador -- <carpeta-de-artefactos>
   ============================================================================ */

use std::fs;
use std::path::{Path, PathBuf};

/// Qué fichero del release es cada instalador y con qué clave lo pide el
/// updater (mismo mapa que el .mjs original).
const MAPA: &[(&str, &str, &str)] = &[
    (".exe", "1-{base}-Windows.exe", "windows-x86_64-nsis"),
    (".msi", "2-{base}-Windows.msi", "windows-x86_64-msi"),
    (".AppImage", "4-{base}-Linux.AppImage", "linux-x86_64-appimage"),
    (".deb", "5-{base}-Linux.deb", "linux-x86_64-deb"),
    (".rpm", "6-{base}-Linux.rpm", "linux-x86_64-rpm"),
    (".tar.gz", "8-{base}.tar.gz", "darwin-aarch64-app"),
];

fn main() {
    let args: Vec<String> = std::env::args().collect();
    //  llega SIN el «--» (se lo come cargo):
    // se toma el primer argumento que no parezca un flag.
    let carpeta = args
        .iter()
        .skip(1)
        .find(|a| !a.starts_with('-'))
        .cloned()
        .unwrap_or_else(|| "artefactos".to_string());

    let conf: serde_json::Value = leer_json("src-tauri/tauri.conf.json");
    let version = conf["version"].as_str().expect("tauri.conf sin version");
    let base = format!("PictoAmigos-{version}");
    let repo = std::env::var("GITHUB_REPOSITORY").unwrap_or_else(|_| "MusiCrazyJavier/pictoamigos".into());

    let mut plataformas = serde_json::Map::new();
    let mut faltan: Vec<String> = Vec::new();

    for (ext, plantilla, clave) in MAPA {
        let Some(origen) = buscar_fichero(Path::new(&carpeta), version, ext) else {
            faltan.push(plantilla.replace("{base}", &base));
            continue;
        };
        let sig = PathBuf::from(format!("{origen}.sig"));
        let firma = match fs::read_to_string(&sig) {
            Ok(t) if !t.trim().is_empty() => t.trim().to_string(),
            _ => {
                eprintln!("  ✗ falta la firma: {}", sig.display());
                eprintln!("    (¿TAURI_SIGNING_PRIVATE_KEY no estaba en la build?)");
                std::process::exit(1);
            }
        };
        let nombre = plantilla.replace("{base}", &base);
        let url = format!(
            "https://github.com/{repo}/releases/download/v-app-v{version}/{}",
            urlencoding(&nombre)
        );
        let mut entrada = serde_json::Map::new();
        entrada.insert("signature".into(), firma.into());
        entrada.insert("url".into(), url.into());
        plataformas.insert(clave.to_string(), entrada.into());
        println!("  ✓ {clave} → {nombre}");
    }

    if !faltan.is_empty() {
        println!("  · no están en esta plataforma: {}", faltan.join(", "));
    }
    if plataformas.is_empty() {
        eprintln!("No encontré instaladores de la {version} en {carpeta}.");
        std::process::exit(1);
    }

    let mut manifiesto = serde_json::Map::new();
    manifiesto.insert("version".into(), version.into());
    manifiesto.insert("pub_date".into(), ahora_rfc3339().into());
    manifiesto.insert(
        "notes".into(),
        format!("PictoAmigos {version} (alpha) — mejoras y correcciones.").into(),
    );
    manifiesto.insert("platforms".into(), plataformas.into());

    let texto = serde_json::to_string_pretty(&serde_json::Value::Object(manifiesto)).unwrap();
    escribir("latest.json", &format!("{texto}\n"));
    println!("\nlatest.json escrito: {} plataforma(s) · versión {version}",
             MAPA.len().saturating_sub(faltan.len()));
}

fn leer_json(ruta: &str) -> serde_json::Value {
    let texto = fs::read_to_string(ruta)
        .unwrap_or_else(|e| panic!("no se pudo leer {ruta}: {e}"));
    serde_json::from_str(&texto).unwrap_or_else(|e| panic!("{ruta} no es JSON: {e}"))
}

fn escribir(ruta: &str, texto: &str) {
    if let Err(e) = fs::write(ruta, texto) {
        eprintln!("  ✗ no pude escribir {ruta}: {e}");
        std::process::exit(1);
    }
}

/** Recorre la carpeta buscando el instalador de ESTA versión con esa extensión.
 *  Ojo: `.tar.gz` también casa con `.gz` por eso se comprueba el final entero. */
fn buscar_fichero(dir: &Path, version: &str, ext: &str) -> Option<String> {
    let entradas = fs::read_dir(dir).ok()?;
    let mut rutas: Vec<PathBuf> = entradas.flatten().map(|e| e.path()).collect();
    rutas.sort();
    for ruta in rutas {
        if ruta.is_dir() {
            if let Some(hijo) = buscar_fichero(&ruta, version, ext) {
                return Some(hijo);
            }
            continue;
        }
        let nombre = ruta.file_name()?.to_string_lossy().to_string();
        if !nombre.ends_with(ext) {
            continue;
        }
        // Si el nombre lleva versión (x.y.z), tiene que ser LA NUESTRA —
        // mismo criterio que el .mjs original y que publicar-instaladores.sh.
        if lleva_version(&nombre) && !nombre.contains(version) {
            continue;
        }
        return Some(ruta.display().to_string());
    }
    None
}

/// ¿El nombre lleva un número de versión (x.y.z)? — réplica del
/// `/\d+\.\d+\.\d+/` del .mjs original.
fn lleva_version(nombre: &str) -> bool {
    use std::sync::OnceLock;
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    RE.get_or_init(|| regex::Regex::new(r"\d+\.\d+\.\d+").expect("regex"))
        .is_match(nombre)
}

/// Percent-encoding mínimo para la URL del asset (espacios → %20).
fn urlencoding(texto: &str) -> String {
    let mut salida = String::with_capacity(texto.len());
    for c in texto.chars() {
        match c {
            ' ' => salida.push_str("%20"),
            _ => salida.push(c),
        }
    }
    salida
}

/// Fecha actual en RFC3339 (Z), igual que `new Date().toISOString()`.
fn ahora_rfc3339() -> String {
    let ahora = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .expect("reloj antes de1970")
        .as_secs();
    // Conversión civil (algoritmo de Howard Hinnant) — suficiente para una
    // fecha; no hace falta zona horaria: todo va en UTC.
    let dias = (ahora / 86400) as i64;
    let seg = ahora % 86400;
    let (h, m, s) = (seg / 3600, (seg % 3600) / 60, seg % 60);
    let z = dias + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = (z - era * 146097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as i64;
    let mth = if mp < 10 { mp + 3 } else { mp - 9 } as i64;
    let anio = if mth <= 2 { y + 1 } else { y };
    format!("{anio:04}-{mth:02}-{d:02}T{h:02}:{m:02}:{s:02}Z")
}

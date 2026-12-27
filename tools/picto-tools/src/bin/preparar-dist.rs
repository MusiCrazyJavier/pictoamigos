/* ============================================================================
   SECCIÓN: EMPACADO-TAURI (tools/picto-tools/src/bin/preparar-dist.rs)
   ---------------------------------------------------------------------------
   Puerto de `tools/preparar-dist.mjs` (Fase R3): prepara la carpeta `dist/`
   que Tauri empaqueta. Si Tauri apuntara a la raíz empaquetaría también .git,
   docs/ y tools/; aquí se copia SOLO lo que la app necesita.

   Nivel de contenido (--nivel):
     completo (lo compila Tauri) → todo el catálogo (imágenes y voz)
     avanzado                    → Básico+Medio+catálogo
     medio (por defecto)         → Básico+Medio
     basico                      → solo el contenido de siempre

   Uso (lo invoca `beforeBuildCommand` de tauri.conf):
     cargo run --release --manifest-path tools/picto-tools/Cargo.toml \
       --bin preparar-dist -- --nivel completo

   La raíz del proyecto se calcula desde CARGO_MANIFEST_DIR (compile time):
   tools/picto-tools → ../.. = raíz ✓ igual que hacía el .mjs con su ruta.

   PARIDAD: la salida tiene que ser LA MISMA que la del .mjs (se comprueba
   con un diff de manifiestos antes de borrar el original).
   ============================================================================ */

use regex::Regex;
use std::fs;
use std::path::{Path, PathBuf};

fn main() {
    let nivel = leer_nivel();
    if !["basico", "medio", "avanzado", "completo"].contains(&nivel.as_str()) {
        eprintln!("  ! --nivel debe ser basico, medio, avanzado o completo (llegó \"{nivel}\")");
        std::process::exit(1);
    }

    let raiz = raiz_del_proyecto();
    let destino = raiz.join("dist");

    /* ---- SECCIÓN: VERSIÓN — se reescribe ANTES de copiar a dist/ ----------
       Así el número que se enseña en la app nunca se desincroniza de
       tauri.conf.json ni del release. -------------------------------------- */
    let conf_texto = leer(&raiz.join("src-tauri/tauri.conf.json"));
    let mut conf: serde_json::Value = serde_json::from_str(&conf_texto)
        .expect("src-tauri/tauri.conf.json no es JSON");
    let version_app = conf["version"].as_str().expect("tauri.conf sin version").to_string();

    let ruta_version = raiz.join("js/data/version.js");
    match fs::read_to_string(&ruta_version) {
        Ok(actual) => {
            let marcada = format!("window.__VERSION__ = {};", serde_json::to_string(&version_app).unwrap());
            if !actual.contains(&marcada) {
                let re = Regex::new(r#"window\.__VERSION__ = "[^"]*";"#).unwrap();
                let mut nueva = re.replace(&actual, marcada.as_str()).to_string();
                if !actual.ends_with('\n') {
                    nueva.push('\n');
                }
                escribir(&ruta_version, &nueva);
                println!("  versión sincronizada: {version_app}");
            }
        }
        Err(_) => println!("  ! falta js/data/version.js (no se podrá enseñar la versión)"),
    }

    /* ---- limpiar y copiar lo básico ------------------------------------- */
    if destino.exists() {
        fs::remove_dir_all(&destino).expect("no se pudo limpiar dist/");
    }
    fs::create_dir_all(&destino).expect("no se pudo crear dist/");

    let incluir = [
        "index.html", "manifest.json", "sw.js", "README.md", "LICENSE",
        "css", "js", "icons", "modelos", "escenas",
    ];
    let mut elementos = 0;
    for elemento in incluir {
        let origen = raiz.join(elemento);
        if !origen.exists() {
            eprintln!("  ! falta: {elemento}");
            continue;
        }
        copiar(&origen, &destino.join(elemento));
        elementos += 1;
    }

    /* SECCIÓN: ICONO-DE-ESCRITORIO — el PAQUETE de la app lleva el icono del
       ARCOÍRIS (el oficial del escritorio); la web se queda con el AZUL, que
       es lo que Pages sirve desde el repo. Aquí solo se sobrescriben los tres
       ficheros web con sus copias en colores (mismos tamaños). */
    let dir_iconos = destino.join("icons");
    for (azul, color) in [
        ("icon-512.png", "icon-512-arcoiris.png"),
        ("icon-192.png", "icon-192-arcoiris.png"),
        ("favicon.png", "favicon-arcoiris.png"),
    ] {
        let desde = dir_iconos.join(color);
        if desde.exists() {
            match fs::copy(&desde, dir_iconos.join(azul)) {
                Ok(_) => println!("  icono de escritorio (arcoíris) → icons/{azul}"),
                Err(e) => eprintln!("  ! icono de colores: {e}"),
            }
        }
    }

    /* modelos/: fuera el modelo de Vosk DESCOMPRIMIDO (caché de herramientas;
       la app usa el .tar.gz). */
    let dir_modelos = destino.join("modelos");
    if let Ok(entradas) = fs::read_dir(&dir_modelos) {
        for hijo in entradas.flatten() {
            if hijo.file_name() == "vosk-model-small-es-0.3" {
                let _ = fs::remove_dir_all(hijo.path());
                println!("  fuera del paquete: modelos/vosk-model-small-es-0.3/ (la app usa el .tar.gz)");
            }
        }
    }

    /* js/vendor/onnxruntime/ NO va a los paquetes (E3-web): en la app el
       ONNX va en Rust; la web (Pages) lo pide de la raíz del repo. */
    let dir_ort = destino.join("js/vendor/onnxruntime");
    if dir_ort.exists() {
        let _ = fs::remove_dir_all(&dir_ort);
        println!("  fuera del paquete: js/vendor/onnxruntime/ (E3-web: la app usa el ONNX de Rust)");
    }

    /* escenas/ solo .webp (las vistas de prueba y los PNG de edición se
       quedan fuera). */
    let dir_escenas = destino.join("escenas");
    if let Ok(entradas) = fs::read_dir(&dir_escenas) {
        for hijo in entradas.flatten() {
            let nombre = hijo.file_name().to_string_lossy().to_string();
            if !nombre.ends_with(".webp") {
                let _ = fs::remove_dir_all(hijo.path());
                let _ = fs::remove_file(hijo.path());
            }
        }
    }

    /* ---- datos que no corresponden al nivel ---------------------------- */
    let datos_quitar: &[&str] = match nivel.as_str() {
        "basico" => &["js/data/niveles-medio.js", "js/data/catalogo.js"],
        "medio" => &["js/data/catalogo.js"],
        _ => &[],
    };
    for ruta in datos_quitar {
        let destino_ruta = destino.join(ruta);
        if destino_ruta.exists() {
            let _ = fs::remove_file(&destino_ruta);
            println!("  fuera del paquete {nivel}: {ruta}");
        }
    }
    if !datos_quitar.is_empty() {
        let idx = destino.join("index.html");
        let mut html = leer(&idx);
        for ruta in datos_quitar {
            let basico = ruta.rsplit('/').next().unwrap_or(ruta);
            html = quitar_script(&html, ruta);
            html = quitar_script(&html, basico);
        }
        escribir(&idx, &html);
    }

    /* ---- pictogramas según el nivel ------------------------------------- */
    let ids_frases = extraer_ids(&leer(&raiz.join("js/data/frases.js")), r"imagen:\s*(\d+)");
    let mut ids_necesarios = ids_basicos(&raiz);
    if nivel != "basico" {
        ids_necesarios.extend(ids_medio(&raiz));
    }
    let imagenes_todas = nivel == "completo";

    let dir_pictos_dest = destino.join("pictos");
    fs::create_dir_all(&dir_pictos_dest).expect("no se pudo crear dist/pictos");
    let mut imagenes = 0usize;
    let mut imagenes_omitidas = 0usize;
    let re_picto = Regex::new(r"^(\d+)_(300|500)\.webp$").unwrap();
    if let Ok(entradas) = fs::read_dir(raiz.join("pictos")) {
        for entrada in entradas.flatten() {
            let nombre = entrada.file_name().to_string_lossy().to_string();
            let paso = if let Some(caps) = re_picto.captures(&nombre) {
                let id = caps[1].to_string();
                let tam = &caps[2];
                if !imagenes_todas && !ids_necesarios.contains(&id) {
                    imagenes_omitidas += 1;
                    continue;
                }
                if !imagenes_todas && tam == "500" && !ids_frases.contains(&id) {
                    imagenes_omitidas += 1;
                    continue;
                }
                true
            } else {
                // ids.txt y el resto no van en el paquete: solo leeme.txt y los
                // dedos del nivel Números (pictos/dedos-N_300.webp, se generan
                // con tools/generar-dedos.py y no tienen id de ARASAAC)
                nombre.eq_ignore_ascii_case("leeme.txt") || nombre.starts_with("dedos-")
            };
            if !paso {
                continue;
            }
            fs::copy(entrada.path(), dir_pictos_dest.join(&nombre))
                .unwrap_or_else(|e| panic!("no pude copiar {nombre}: {e}"));
            imagenes += 1;
        }
    }

    /* ---- audios según el nivel (aún sin MP3 desde E3; E2 los volverá) --- */
    let mp3_medio: Vec<String> = if nivel == "basico" { audios_medio(&raiz) } else { Vec::new() };
    let mp3_catalogo: Vec<String> =
        if nivel == "avanzado" || nivel == "completo" { Vec::new() } else { audios_catalogo(&raiz) };
    let dir_audio_dest = destino.join("audio");
    fs::create_dir_all(&dir_audio_dest).expect("no se pudo crear dist/audio");
    let mut audios = 0usize;
    let mut audios_omitidos = 0usize;
    if let Ok(entradas) = fs::read_dir(raiz.join("audio")) {
        for entrada in entradas.flatten() {
            let nombre = entrada.file_name().to_string_lossy().to_string();
            if !nombre.ends_with(".mp3") {
                continue; // LEEME.md: no es audio (E3)
            }
            if mp3_medio.contains(&nombre) || mp3_catalogo.contains(&nombre) {
                audios_omitidos += 1;
                continue;
            }
            fs::copy(entrada.path(), dir_audio_dest.join(&nombre))
                .unwrap_or_else(|e| panic!("no pude copiar {nombre}: {e}"));
            audios += 1;
        }
    }
    println!(
        "  pictogramas: {imagenes} copiados · {imagenes_omitidas} fuera del nivel {nivel}"
    );
    println!("  audios: {audios} copiados · {audios_omitidos} fuera del nivel {nivel}");

    /* ---- index.html: marca de build + ?v=versión ------------------------ */
    let indice = destino.join("index.html");
    let mut html = leer(&indice);
    let sello = format!("build {}", iso_corto());
    if !html.contains("__BUILD_STAMP__") {
        html = html.replacen(
            "<head>",
            &format!("<head>\n  <script>window.__BUILD_STAMP__ = {};</script>",
                     serde_json::to_string(&sello).unwrap()),
            1,
        );
    } else {
        let re = Regex::new(r#"window\.__BUILD_STAMP__ = "[^"]*""#).unwrap();
        html = re
            .replace(&html, format!("window.__BUILD_STAMP__ = {}", serde_json::to_string(&sello).unwrap()))
            .to_string();
    }
    let re_recursos = Regex::new(r#"(src|href)="([^"?]+\.(?:js|css))""#).unwrap();
    html = re_recursos
        .replace_all(&html, format!("$1=\"$2?v={version_app}\""))
        .to_string();
    escribir(&indice, &html);

    /* ---- tauri.conf: la ventana abre index.html?v=versión --------------- */
    let conf_ruta = raiz.join("src-tauri/tauri.conf.json");
    let url_ventana = format!("index.html?v={version_app}");
    if let Some(ventana) = conf["app"]["windows"].get(0) {
        if ventana["url"].as_str() != Some(url_ventana.as_str()) {
            conf["app"]["windows"][0]["url"] = url_ventana.clone().into();
            escribir(&conf_ruta, &format!("{}\n", serde_json::to_string_pretty(&conf).unwrap()));
            println!("tauri.conf.json -> app.windows[0].url = {url_ventana}");
        }
    }

    /* ---- forzar la re-expansión de tauri::generate_context! -------------
       Si lib.rs no cambia, la compilación incremental reutiliza la expansión
       anterior y el binario se queda con JS/CSS VIEJOS. Tocar el CONTENIDO
       (no el mtime) fuerza la re-expansión en cada build. ----------------- */
    let lib_rs = raiz.join("src-tauri/src/lib.rs");
    if let Ok(lib) = fs::read_to_string(&lib_rs) {
        let marca = format!("// build-stamp: {}", ahora_millis());
        let nueva = if lib.contains("// build-stamp:") {
            let re = Regex::new(r"// build-stamp: .*").unwrap();
            re.replace(&lib, marca.as_str()).to_string()
        } else {
            format!("{}\n\n{}\n", lib.trim_end(), marca)
        };
        escribir(&lib_rs, &nueva);
    }

    let bytes = tamano(&destino);
    println!(
        "dist/ listo (nivel {nivel}): {elementos} elementos, {imagenes} pictogramas, \
         {audios} audios · {:.1} MB · versión {version_app}",
        bytes as f64 / 1024.0 / 1024.0
    );
}

/* ======================= utilidades ======================= */

/// Raíz del proyecto: tools/picto-tools → ../.. (compile time).
fn raiz_del_proyecto() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .and_then(|t| t.parent())
        .expect("no se pudo calcular la raíz del proyecto")
        .to_path_buf()
}

fn leer_nivel() -> String {
    let args: Vec<String> = std::env::args().skip(1).collect();
    for (i, a) in args.iter().enumerate() {
        if let Some(v) = a.strip_prefix("--nivel=") {
            return v.to_string();
        }
        if a == "--nivel" {
            if let Some(v) = args.get(i + 1) {
                return v.clone();
            }
        }
    }
    "medio".to_string()
}

fn leer(ruta: &Path) -> String {
    fs::read_to_string(ruta).unwrap_or_default()
}

fn escribir(ruta: &Path, texto: &str) {
    if let Err(e) = fs::write(ruta, texto) {
        panic!("no pude escribir {}: {e}", ruta.display());
    }
}

/// Copia recursiva (el cpSync del .mjs).
fn copiar(origen: &Path, destino: &Path) {
    if origen.is_dir() {
        fs::create_dir_all(destino).unwrap_or_else(|e| panic!("no pude crear {}: {e}", destino.display()));
        for entrada in fs::read_dir(origen).unwrap_or_else(|e| panic!("{}", e)).flatten() {
            copiar(&entrada.path(), &destino.join(entrada.file_name()));
        }
    } else if let Some(padre) = destino.parent() {
        fs::create_dir_all(padre).ok();
        fs::copy(origen, destino).unwrap_or_else(|e| panic!("no pude copiar {}: {e}", origen.display()));
    }
}

fn tamano(ruta: &Path) -> u64 {
    let meta = match fs::metadata(ruta) {
        Ok(m) => m,
        Err(_) => return 0,
    };
    if meta.is_file() {
        return meta.len();
    }
    let mut total = 0;
    if let Ok(entradas) = fs::read_dir(ruta) {
        for entrada in entradas.flatten() {
            total += tamano(&entrada.path());
        }
    }
    total
}

/** Quita un `<script src="…">` del index.html (igual que el .mjs: la primera
 *  ocurrencia, con sus espacios delante). */
fn quitar_script(html: &str, ruta: &str) -> String {
    let escapado = regex::escape(ruta);
    let re = Regex::new(&format!(r#"\s*<script src="{escapado}"></script>"#)).unwrap();
    re.replace(html, "").to_string()
}

/** Extrae ids con un patrón tipo `:\s*(\d+)\s*[,}]`. */
fn extraer_ids(texto: &str, patron: &str) -> Vec<String> {
    let re = Regex::new(patron).expect("patrón de ids inválido");
    re.captures_iter(texto).map(|c| c[1].to_string()).collect()
}

/** IDs del vocabulario Básico: pictos.js, las imágenes de frases.js y el
 *  mapa de cuerpo.js (mismas expresiones que el .mjs). */
fn ids_basicos(raiz: &Path) -> Vec<String> {
    let mut ids = Vec::new();
    ids.extend(extraer_ids(&leer(&raiz.join("js/data/pictos.js")), r":\s*(\d+)\s*[,}]"));
    ids.extend(extraer_ids(&leer(&raiz.join("js/data/frases.js")), r"imagen:\s*(\d+)"));
    ids.extend(extraer_ids(&leer(&raiz.join("js/data/cuerpo.js")), r#""\s*:\s*(\d+)\s*[,}]"#));
    ids
}

/** IDs del nivel Medio (niveles-medio.js). */
fn ids_medio(raiz: &Path) -> Vec<String> {
    extraer_ids(&leer(&raiz.join("js/data/niveles-medio.js")), r":\s*(\d+)\s*[,}]")
}

/** Literales que la propia app pronuncia (botones, avisos): todos los textos
 *  entrecomillados de `js/… .js`. Sus MP3 nunca se quitan del paquete. */
fn literales_de_la_app(raiz: &Path) -> Vec<String> {
    let mut set = Vec::new();
    let dir = raiz.join("js");
    let Ok(entradas) = fs::read_dir(&dir) else { return set };
    let re = Regex::new(r#""([^"\n]{1,40})"|'([^'\n]{1,40})'"#).unwrap();
    for entrada in entradas.flatten() {
        let nombre = entrada.file_name().to_string_lossy().to_string();
        if !nombre.ends_with(".js") {
            continue;
        }
        let txt = leer(&entrada.path());
        for caps in re.captures_iter(&txt) {
            let t = caps.get(1).or_else(|| caps.get(2)).map(|m| m.as_str().trim().to_string()).unwrap_or_default();
            if !t.is_empty() {
                set.push(t);
            }
        }
    }
    set
}

/** Palabras del nivel Medio y sus MP3 (fuente: sonidos.js). */
fn audios_medio(raiz: &Path) -> Vec<String> {
    let medio = leer(&raiz.join("js/data/niveles-medio.js"));
    let mut palabras: Vec<String> = Vec::new();
    let re_pal = Regex::new(r#""((?:[^"\\]|\\.)+)"\s*:\s*\d"#).unwrap();
    for caps in re_pal.captures_iter(&medio) {
        palabras.push(caps[1].to_string());
    }
    let re_lista = Regex::new(r"palabras:\s*\[([^\]]*)\]").unwrap();
    let re_cita = Regex::new(r#""((?:[^"\\]|\\.)+)""#).unwrap();
    for caps in re_lista.captures_iter(&medio) {
        for w in re_cita.captures_iter(&caps[1]) {
            palabras.push(w[1].to_string());
        }
    }
    if palabras.is_empty() {
        // plan B: la lista de pendientes
        for linea in leer(&raiz.join("tools/audios-nuevos.txt")).lines() {
            let t = linea.trim();
            if !t.is_empty() && !t.starts_with('#') {
                palabras.push(t.to_string());
            }
        }
    }
    let interfaz = literales_de_la_app(raiz);
    let mut archivos: Vec<String> = Vec::new();
    let sonidos = leer(&raiz.join("js/data/sonidos.js"));
    let re_mp3 = Regex::new(r#""((?:[^"\\]|\\.)+)"\s*:\s*"([^"]+\.mp3)""#).unwrap();
    let mut por_interfaz = 0;
    for caps in re_mp3.captures_iter(&sonidos) {
        if !palabras.contains(&caps[1].to_string()) {
            continue;
        }
        if interfaz.contains(&caps[1].to_string()) {
            por_interfaz += 1;
            continue;
        }
        archivos.push(caps[2].to_string());
    }
    if por_interfaz > 0 {
        println!(
            "  ({por_interfaz} audios del Medio se conservan tambien en el paquete Basico \
             porque la app los usa en sus botones/avisos)"
        );
    }
    archivos
}

/** MP3 del catálogo COMPLETO: solo van en el paquete Avanzado (la fuente es
 *  el propio catalogo.js — ver el aviso de bug en el .mjs original). */
fn audios_catalogo(raiz: &Path) -> Vec<String> {
    let catalogo = leer(&raiz.join("js/data/catalogo.js"));
    let re_pal = Regex::new(r#""((?:[^"\\]|\\.)+)"\s*:\s*\d"#).unwrap();
    let palabras: Vec<String> = re_pal.captures_iter(&catalogo).map(|c| c[1].to_string()).collect();
    if palabras.is_empty() {
        return Vec::new();
    }
    let interfaz = literales_de_la_app(raiz);
    let mut archivos: Vec<String> = Vec::new();
    let mut conservados = 0;
    let sonidos = leer(&raiz.join("js/data/sonidos.js"));
    let re_mp3 = Regex::new(r#""((?:[^"\\]|\\.)*)"\s*:\s*"([^"]+\.mp3)""#).unwrap();
    for caps in re_mp3.captures_iter(&sonidos) {
        if !palabras.contains(&caps[1].to_string()) {
            continue;
        }
        if interfaz.contains(&caps[1].to_string()) {
            conservados += 1;
            continue;
        }
        archivos.push(caps[2].to_string());
    }
    if conservados > 0 {
        println!(
            "  ({conservados} audios del catálogo se conservan tambien en el paquete \
             Basico porque la app los usa en sus botones/avisos)"
        );
    }
    archivos
}

/// Marca de build: `build YYYY-MM-DDTHH:MM:SS` (igual que toISOString()[0..19]).
fn iso_corto() -> String {
    let (a, b) = civil_desde_epoch();
    format!("{a}T{b}")
}

fn ahora_millis() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

/// (fecha "YYYY-MM-DD", hora "HH:MM:SS") en UTC — algoritmo de Hinnant.
fn civil_desde_epoch() -> (String, String) {
    let ahora = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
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
    (
        format!("{anio:04}-{mth:02}-{d:02}"),
        format!("{h:02}:{m:02}:{s:02}"),
    )
}

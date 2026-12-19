/**
 * SECCIÓN: EMPACADO-TAURI — prepara la carpeta `dist/` que Tauri empaqueta.
 *
 * Por qué existe: si Tauri apuntara a la raíz del proyecto empaquetaría también
 * .git (43 MB), docs/ y tools/. Este script copia SOLO lo que la app necesita
 * para funcionar (incluidos los MP3, el modelo de voz y la licencia).
 *
 * Nivel de contenido empaquetado (--nivel):
 *   completo (el que compila Tauri) -> todo lo que la app puede enseñar: las
 *                            14.090 imágenes del catálogo (107 MB) y los 9.272 MP3
 *                            (106 MB). dist ~252 MB. Es el paquete pensado para un
 *                            niño sin conexión: busca, enseña y pronuncia cualquier
 *                            palabra del catálogo de ARASAAC sin tocar internet.
 *   avanzado              -> las imágenes de Básico+Medio (1.979) y TODOS los MP3
 *                            (9.272). El buscador del nivel Avanzado funciona y
 *                            suena entero; solo las imágenes fuera del paquete se
 *                            piden al CDN de ARASAAC y se quedan en caché.
 *   medio (por defecto)   -> los pictogramas y MP3 del contenido de siempre MÁS los
 *                            del nivel Medio (1.979 imágenes ~14 MB + 2.075 audios
 *                            ~19 MB). Así el ajuste «Contenido» de Ajustes
 *                            funciona sin internet también en Medio.
 *   basico                -> solo el contenido de siempre (219 imágenes ~1,2 MB y
 *                            ~311 MP3): instalador ~110 MB más ligero, pero al pasar
 *                            a Medio la app tendrá que descargar imágenes y usar la
 *                            voz del dispositivo para las palabras nuevas.
 *
 * Uso:
 *   node tools/preparar-dist.mjs                    # paquete con el nivel Medio
 *   node tools/preparar-dist.mjs --nivel completo   # el del instalador: todo dentro
 *   node tools/preparar-dist.mjs --nivel basico     # paquete ligero (solo Básico)
 * Lo ejecuta Tauri automáticamente con `beforeBuildCommand`.
 * Está en Node (y no en Python) para que funcione igual en Linux, macOS y
 * Windows, tanto aquí como en los runners de GitHub Actions.
 *
 * Salida: dist/  (añadida a .gitignore)
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
const DESTINO = join(RAIZ, "dist");

const NIVEL = ((process.argv.find(a => a.startsWith("--nivel=")) || "").split("=")[1])
  || (process.argv.includes("--nivel") ? process.argv[process.argv.indexOf("--nivel") + 1] : "")
  || "medio";
if (!["basico", "medio", "avanzado", "completo"].includes(NIVEL)) {
  console.error(`  ! --nivel debe ser basico, medio, avanzado o completo (llegó "${NIVEL}")`);
  process.exit(1);
}

// Ficheros y carpetas que la app necesita en tiempo de ejecución
const INCLUIR = [
  "index.html",
  "manifest.json",
  "sw.js",
  "README.md",
  "LICENSE",
  "css",
  "js",
  "icons",
  "modelos", // modelo Vosk (34 MB) -> reconocimiento de voz sin conexión
  "escenas", // escenas de Formar Frases (12 WebP, ~600 KB en total)
];
// `audio` y `pictos` se filtran según el nivel elegido (más abajo)
const AUDIO = "audio";
const PICTOS = "pictos";

function leer(ruta) {
  return existsSync(ruta) ? readFileSync(ruta, "utf8") : "";
}

/** IDs del vocabulario Básico: js/data/pictos.js, los pictogramas de cuerpo.js
 *  (mapa `"palabra": ID`) y las imágenes grandes de frases.js. */
function idsBasicos() {
  const ids = new Set();
  for (const m of leer(join(RAIZ, "js", "data", "pictos.js")).matchAll(/:\s*(\d+)\s*[,}]/g)) ids.add(m[1]);
  for (const m of leer(join(RAIZ, "js", "data", "frases.js")).matchAll(/imagen:\s*(\d+)/g)) ids.add(m[1]);
  // cuerpo.js tiene su propio mapa `PICTOS_CUERPO = { "cabeza": 2673, ... }`
  for (const m of leer(join(RAIZ, "js", "data", "cuerpo.js")).matchAll(/"\s*:\s*(\d+)\s*[,}]/g)) ids.add(m[1]);
  return ids;
}

/** IDs del nivel Medio (js/data/niveles-medio.js). */
function idsMedio() {
  const ids = new Set();
  for (const m of leer(join(RAIZ, "js", "data", "niveles-medio.js")).matchAll(/:\s*(\d+)\s*[,}]/g)) ids.add(m[1]);
  return ids;
}

/** Palabras que la propia app pronuncia (botones, avisos, felicitaciones): son
 *  literales en los ficheros js/*.js. Sus MP3 NUNCA se quitan del paquete Básico,
 *  aunque la palabra también aparezca en el nivel Medio (ej. «Siguiente»). */
function literalesDeLaApp() {
  const set = new Set();
  const dir = join(RAIZ, "js");
  if (!existsSync(dir)) return set;
  for (const fich of readdirSync(dir)) {
    if (!fich.endsWith(".js")) continue;
    const txt = readFileSync(join(dir, fich), "utf8");
    for (const m of txt.matchAll(/"([^"\n]{1,40})"|'([^'\n]{1,40})'/g)) {
      const t = (m[1] !== undefined ? m[1] : m[2]).trim();
      if (t) set.add(t);
    }
  }
  return set;
}

/** MP3 que corresponden al vocabulario del nivel Medio (sus palabras están en
 *  js/data/niveles-medio.js y su fichero sale de js/data/sonidos.js). */
function audiosMedio() {
  const palabras = new Set();
  const medio = leer(join(RAIZ, "js", "data", "niveles-medio.js"));
  for (const m of medio.matchAll(/"((?:[^"\\]|\\.)+)"\s*:\s*\d/g)) palabras.add(m[1]);
  for (const m of medio.matchAll(/palabras:\s*\[([^\]]*)\]/g))
    for (const w of m[1].matchAll(/"((?:[^"\\]|\\.)+)"/g)) palabras.add(w[1]);
  if (!palabras.size) {                        // plan B: la lista de pendientes
    for (const l of leer(join(RAIZ, "tools", "audios-nuevos.txt")).split("\n")) {
      const t = l.trim();
      if (t && !t.startsWith("#")) palabras.add(t);
    }
  }
  const archivos = new Set();
  const interfaz = literalesDeLaApp();
  let porInterfaz = 0;
  for (const m of leer(join(RAIZ, "js", "data", "sonidos.js"))
        .matchAll(/"((?:[^"\\]|\\.)+)"\s*:\s*"([^"]+\.mp3)"/g)) {
    if (!palabras.has(m[1])) continue;
    if (interfaz.has(m[1])) { porInterfaz++; continue; }   // es un boton de la app
    archivos.add(m[2]);
  }
  if (porInterfaz)
    console.log(`  (${porInterfaz} audios del Medio se conservan tambien en el paquete Basico ` +
                "porque la app los usa en sus botones/avisos)");
  return archivos;
}

/** MP3 del catálogo COMPLETO (js/data/catalogo.js): solo van en el
 *  paquete Avanzado. Si no se filtraran, los ~80 MB del catálogo inflarían
 *  también el paquete Básico, que solo necesita el vocabulario básico.
 *
 *  OJO (bug de la 0.2.3): antes leía tools/audios-catalogo.txt, una lista
 *  huérfana que ya no regeneraba NINGUNA herramienta. Con los +4.247
 *  sinónimos del «paso A» le faltaban 4.253 palabras y se colaban 4.267 MP3
 *  de catálogo en los paquetes Básico y Medio (+80 MB de más). Ahora la
 *  fuente única es el propio catalogo.js. Las palabras BASE no están ahí
 *  (viven en pictos.js/cuerpo.js: comprobado, están disjuntos), así que el
 *  vocabulario de siempre no se queda mudo. */
function audiosCatalogo() {
  const archivos = new Set();
  const palabras = new Set();
  for (const m of leer(join(RAIZ, "js", "data", "catalogo.js"))
        .matchAll(/"((?:[^"\\]|\\.)+)"\s*:\s*\d/g)) palabras.add(m[1]);
  if (!palabras.size) return archivos;
  // Los literales de la app (botones, avisos, cifras) NUNCA se quitan del
  // paquete Básico: si faltaran, esos botones quedarían mudos.
  const interfaz = literalesDeLaApp();
  let conservados = 0;
  for (const m of leer(join(RAIZ, "js", "data", "sonidos.js"))
        .matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"([^"]+\.mp3)"/g)) {
    if (!palabras.has(m[1])) continue;
    if (interfaz.has(m[1])) { conservados++; continue; }
    archivos.add(m[2]);
  }
  if (conservados)
    console.log(`  (${conservados} audios del catálogo se conservan tambien en el ` +
                "paquete Basico porque la app los usa en sus botones/avisos)");
  return archivos;
}

function tamano(ruta) {
  const st = statSync(ruta);
  if (st.isFile()) return st.size;
  let total = 0;
  for (const hijo of readdirSync(ruta)) total += tamano(join(ruta, hijo));
  return total;
}

/* ---- SECCIÓN: VERSIÓN — se reescribe antes de copiar a dist/ ------------
   Así el número que se enseña en la app (pantalla de carga y Ajustes) nunca
   se desincroniza de tauri.conf.json ni del release. ---------------------- */
const rutaVersion = join(RAIZ, "js", "data", "version.js");
// Se lee AQUÍ la versión (y no se usa la const `version` de más abajo): esa
// se declara después y en JS eso es un error (temporal dead zone) -> el build
// entero fallaba con "Cannot access 'version' before initialization".
const versionApp = JSON.parse(
  readFileSync(join(RAIZ, "src-tauri", "tauri.conf.json"), "utf8")).version;
/* CodeQL (js/file-system-race): NO se comprueba con existsSync y se lee
   después — entre una cosa y otra el fichero puede cambiar. Se lee UNA vez
   y si falla (no existe, sin permisos) se avisa y se sigue. */
let actualVersion = null;
try { actualVersion = readFileSync(rutaVersion, "utf8"); }
catch (e) {
  console.log("  ! falta js/data/version.js (no se podrá enseñar la versión)");
}
if (actualVersion !== null) {
  const marcada = `window.__VERSION__ = ${JSON.stringify(versionApp)};`;
  if (!actualVersion.includes(marcada)) {
    writeFileSync(rutaVersion, actualVersion.replace(
      /window\.__VERSION__ = "[^"]*";/, marcada) + (actualVersion.endsWith("\n") ? "" : "\n"));
    console.log(`  versión sincronizada: ${versionApp}`);
  }
}

if (existsSync(DESTINO)) rmSync(DESTINO, { recursive: true, force: true });
mkdirSync(DESTINO, { recursive: true });

let elementos = 0;
for (const elemento of INCLUIR) {
  const origen = join(RAIZ, elemento);
  if (!existsSync(origen)) {
    console.error(`  ! falta: ${elemento}`);
    continue;
  }
  cpSync(origen, join(DESTINO, elemento), { recursive: true });
  elementos++;
}

/* modelos/: solo archivos, sin caché de herramientas --------------
   El modelo de Vosk DESCOMPRIMIDO (vosk-model-small-es-0.3/, 53 MB) es
   caché local de las herramientas: la app usa el .tar.gz (js/mic.js →
   RUTA_MODELO) y en la CI ni siquiera existe. Sin este filtro, una máquina
   de desarrollo que haya descomprimido el modelo sube 53 MB de más a cada
   paquete. */
for (const hijo of readdirSync(join(DESTINO, "modelos"))) {
  if (hijo === "vosk-model-small-es-0.3") {
    rmSync(join(DESTINO, "modelos", hijo), { recursive: true, force: true });
    console.log("  fuera del paquete: modelos/vosk-model-small-es-0.3/ (la app usa el .tar.gz)");
  }
}

/* js/vendor/onnxruntime/ NO va a los paquetes (E3-web) ------------------
   Son ~14,5 MB de runtime WASM para sintetizar la voz en el NAVEGADOR
   (Firefox, Brave, Zen…). En la app el modelo va en Rust (comando
   `sintetizar` de src-tauri/src/voz.rs), así que aquí no se usa: fuera.
   La WEB sí los necesita y no se ve afectada: Pages sirve la raíz del repo,
   no dist/. */
const dirOrt = join(DESTINO, "js", "vendor", "onnxruntime");
if (existsSync(dirOrt)) {
  rmSync(dirOrt, { recursive: true, force: true });
  console.log("  fuera del paquete: js/vendor/onnxruntime/ (E3-web: la app usa el ONNX de Rust)");
}

/* escenas/ solo lleva IMÁGENES .webp: las vistas de prueba (muestra.html,
   todas.html, candidatas.html), la carpeta candidatas/ y los PNG de edición
   (f05-para-editar.png) son material de desarrollo y no deben ir dentro de
   la app. */
const dirEscenas = join(DESTINO, "escenas");
if (existsSync(dirEscenas)) {
  for (const f of readdirSync(dirEscenas)) {
    if (!f.endsWith(".webp")) rmSync(join(dirEscenas, f), { recursive: true });
  }
}

/* ------ datos que no corresponden al nivel: se quitan del paquete ---------
   Así la app no ofrece lo que el paquete no lleva (p. ej. el buscador del
   nivel Avanzado en un paquete Básico, que no tendría sus audios).
   contenido.js ya comprueba `if (window.CATALOGO)`, así que basta con no
   servir el fichero: la app degrada sola y no se rompe nada.              */
const datosSegunNivel = {
  basico:   ["js/data/niveles-medio.js", "js/data/catalogo.js"],
  medio:    ["js/data/catalogo.js"],
  avanzado: [],
  completo: []
};
const datosQuitar = datosSegunNivel[NIVEL] || [];
for (const ruta of datosQuitar) {
  const destino = join(DESTINO, ruta);
  if (existsSync(destino)) { rmSync(destino); console.log(`  fuera del paquete ${NIVEL}: ${ruta}`); }
}
if (datosQuitar.length) {
  const idx = join(DESTINO, "index.html");
  let html = readFileSync(idx, "utf8");
  /* CodeQL (js/incomplete-sanitization): al montar la RegExp solo se escapaba
     «/», no la barra invertida ni los metacaracteres. Aquí `ruta` viene de una
     constante propia (no de entrada externa), pero se escapa bien igualmente:
     cualquier carácter de RegExp se convierte en literal. */
  const escaparRegExp = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const ruta of datosQuitar) {
    const basico = ruta.split("/").pop();
    html = html.replace(new RegExp(`\\s*<script src="${escaparRegExp(ruta)}"><\\/script>`), "");
    html = html.replace(new RegExp(`\\s*<script src="${escaparRegExp(basico)}"><\\/script>`), "");
  }
  writeFileSync(idx, html);
}

/* ------ pictogramas: solo los que hacen falta según el nivel elegido -------
   `--nivel completo` copia los 14.090 WebP (107 MB): es el paquete para que el
   niño pueda ver CUALQUIER palabra del catálogo sin internet. En los demás
   niveles lo que no está dentro de la app se pide al CDN de ARASAAC la primera
   vez y queda en la caché (sw.js), así que la app sigue funcionando sin conexión. */
const idsNormales = idsBasicos();
const idsFrases = new Set([...leer(join(RAIZ, "js", "data", "frases.js")).matchAll(/imagen:\s*(\d+)/g)].map(m => m[1]));
const idsNecesarios = new Set(idsNormales);
if (NIVEL !== "basico") for (const id of idsMedio()) idsNecesarios.add(id);
const imagenesTodas = NIVEL === "completo";

mkdirSync(join(DESTINO, PICTOS), { recursive: true });
let imagenes = 0, imagenesOmitidas = 0;
for (const archivo of readdirSync(join(RAIZ, PICTOS))) {
  const m = archivo.match(/^(\d+)_(300|500)\.webp$/);
  if (m) {
    if (!imagenesTodas && !idsNecesarios.has(m[1])) { imagenesOmitidas++; continue; }
    if (!imagenesTodas && m[2] === "500" && !idsFrases.has(m[1])) { imagenesOmitidas++; continue; }
  } else if (!/^leeme\.txt$/i.test(archivo)) {
    continue;                      // ids.txt y el resto no van en el paquete
  }
  copyFileSync(join(RAIZ, PICTOS, archivo), join(DESTINO, PICTOS, archivo));
  imagenes++;
}

/* ------ audios: se filtran según el nivel elegido -------------------------
   Básico  -> vocabulario básico (sin Medio ni catálogo)
   Medio   -> básico + nivel Medio (sin catálogo completo)
   Avanzado y Completo -> todo, incluidos los ~7.200 MP3 del catálogo ARASAAC */
const mp3Medio = NIVEL === "basico" ? audiosMedio() : new Set();
const mp3Catalogo = (NIVEL === "avanzado" || NIVEL === "completo") ? new Set() : audiosCatalogo();
mkdirSync(join(DESTINO, AUDIO), { recursive: true });
let audios = 0, audiosOmitidos = 0;
for (const archivo of readdirSync(join(RAIZ, AUDIO))) {
  if (!archivo.endsWith(".mp3")) continue;   // LEEME.md: no es audio (E3)
  if (mp3Medio.has(archivo) || mp3Catalogo.has(archivo)) { audiosOmitidos++; continue; }
  copyFileSync(join(RAIZ, AUDIO, archivo), join(DESTINO, AUDIO, archivo));
  audios++;
}
console.log(`  pictogramas: ${imagenes} copiados · ${imagenesOmitidas} fuera del nivel ${NIVEL}`);
console.log(`  audios: ${audios} copiados · ${audiosOmitidos} fuera del nivel ${NIVEL}`);

const bytes = await tamano(DESTINO);

/* ---------------------------------------------------------------------------
 * CACHÉ DEL WEBVIEW (importante): WebKit guarda en disco index.html y los
 * JS/CSS, así que sin medida las actualizaciones seguirían mostrando el código
 * viejo. Solución:
 *   1) subrecursos con ?v=VERSION  (index.html en dist/)
 *   2) la ventana abre index.html?v=VERSION  (tauri.conf.json)
 * La VERSION es la de la app: solo cambia al publicar una nueva versión.
 * ------------------------------------------------------------------------ */
const confRuta = join(RAIZ, "src-tauri", "tauri.conf.json");
const conf = JSON.parse(readFileSync(confRuta, "utf8"));
const version = conf.version;
const indice = join(DESTINO, "index.html");
let html = readFileSync(indice, "utf8");
// Marca de build visible en runtime (diagnóstico de versiones)
const sello = "build " + new Date().toISOString().slice(0, 19).replace("T", " ");
if (!html.includes("__BUILD_STAMP__")) {
  html = html.replace("<head>", `<head>\n  <script>window.__BUILD_STAMP__ = ${JSON.stringify(sello)};</script>`);
} else {
  html = html.replace(/window\.__BUILD_STAMP__ = "[^"]*"/, `window.__BUILD_STAMP__ = ${JSON.stringify(sello)}`);
}
html = html.replace(/(src|href)="([^"?]+\.(?:js|css))"/g, `$1="$2?v=${version}"`);
writeFileSync(indice, html);

const urlVentana = `index.html?v=${version}`;
const ventana = conf.app && conf.app.windows && conf.app.windows[0];
if (ventana && ventana.url !== urlVentana) {
  ventana.url = urlVentana;
  writeFileSync(confRuta, JSON.stringify(conf, null, 2) + "\n");
  console.log(`tauri.conf.json -> app.windows[0].url = ${urlVentana}`);
}

/* IMPORTANTE: tauri::generate_context!() lee los assets al expandir la macro
 * en src/lib.rs. Si lib.rs no cambia, la compilación incremental reutiliza la
 * expansión anterior y el binario se queda con JS/CSS VIEJOS. Tocar lib.rs
 * fuerza la re-expansión en cada build. */
const libRs = join(RAIZ, "src-tauri", "src", "lib.rs");
try {
  // Cambiar el CONTENIDO (no solo el mtime): la compilación incremental de
  // rustc reutiliza la expansión de la macro si el texto no cambia, y el
  // binario se quedaría con los assets viejos aunque dist/ esté actualizado.
  let lib = readFileSync(libRs, "utf8");
  const marca = "// build-stamp: " + Date.now();
  if (lib.includes("// build-stamp:")) {
    lib = lib.replace(/\/\/ build-stamp: .*/, marca);
  } else {
    lib = lib.trimEnd() + "\n\n" + marca + "\n";
  }
  writeFileSync(libRs, lib);
} catch (_) {}

console.log(`dist/ listo (nivel ${NIVEL}): ${elementos} elementos, ${imagenes} pictogramas, ` +
            `${audios} audios · ${(bytes / 1024 / 1024).toFixed(1)} MB · versión ${version}`);

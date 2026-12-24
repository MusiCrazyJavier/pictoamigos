/* ============================================================================
   SECCIÓN: WASM (wasm/src/lib.rs)
   ---------------------------------------------------------------------------
   Puente fino entre el navegador y `picto-logica` (la lógica pura ya
   probada en R1a). La app y la web cargan ESTE wasm: así hay una sola
   implementación de niveles, buscador y comparador de voz.

   Convenciones:
     · el NIVEL («basico»/«medio»/«avanzado») lo mantiene el JavaScript en
       localStorage y se pasa como parámetro: aquí no hay estado;
     · lo que son objetos/arrays en JS viaja como STRING JSON (el adaptador
       hace JSON.parse) — sin dependencias extra y sin sorpresas de formato;
     · las pruebas de paridad (logica/tests/paridad.rs) siguen valiendo: este
       archivo solo llama a las mismas funciones.
   ============================================================================ */

use picto_logica::{comparar, contenido, datos};
use wasm_bindgen::prelude::*;

/* ---------- Contenido (puerto de js/contenido.js) ---------- */

/// ID del pictograma de una palabra; `undefined` (falsy, como el null del JS).
///
/// OJO con el tipo: wasm-bindgen convierte `u64` en **BigInt** de JavaScript
/// (rompería `JSON.stringify` y los `if (id)` de las pantallas), así que se
/// devuelve `u32` — los IDs de ARASAAC llegan como mucho a5 cifras.
#[wasm_bindgen]
pub fn id_de(palabra: &str) -> Option<u32> {
    contenido::id_de(datos(), palabra).map(|id| id as u32)
}

/// Niveles que se suman al HOME, como JSON: `[{id,nombre,icono,color,palabras}]`.
#[wasm_bindgen]
pub fn niveles_extra(nivel: &str) -> String {
    serde_json::to_string(&contenido::niveles_extra(datos(), nivel)).unwrap_or_else(|_| "[]".into())
}

/// ¿Está disponible el buscador del catálogo completo?
#[wasm_bindgen]
pub fn con_buscador(nivel: &str) -> bool {
    contenido::con_buscador(datos(), nivel)
}

/// Buscador por prefijo, como JSON: `[{palabra,id}]` (mismo formato que el JS).
#[wasm_bindgen]
pub fn buscar(nivel: &str, texto: &str, max: u32) -> String {
    serde_json::to_string(&contenido::buscar(datos(), nivel, texto, max as usize))
        .unwrap_or_else(|_| "[]".into())
}

/// Vocabulario accesible, como JSON: `[[claveSinTilde,palabra], …]`.
#[wasm_bindgen]
pub fn vocabulario(nivel: &str) -> String {
    serde_json::to_string(&contenido::vocabulario(datos(), nivel)).unwrap_or_else(|_| "[]".into())
}

/// El texto que enseña Ajustes.
#[wasm_bindgen]
pub fn resumen(nivel: &str) -> String {
    contenido::resumen(datos(), nivel)
}

/// ¿Hay nivel Medio / catálogo completo? (equivalente a `!!window.X`)
#[wasm_bindgen]
pub fn hay_medio() -> bool {
    datos().hay_medio()
}

#[wasm_bindgen]
pub fn hay_catalogo() -> bool {
    datos().hay_catalogo()
}

/// Las tres opciones del selector de contenido, como JSON.
#[wasm_bindgen]
pub fn opciones() -> String {
    serde_json::to_string(contenido::opciones()).unwrap_or_else(|_| "[]".into())
}

/* ---------- Comparador de voz (puerto de la sección A de js/mic.js) ---------- */

/// Compara lo dicho con la palabra objetivo. `candidatos` es un JSON array de
/// strings; devuelve `{ok, similitud, texto}` en JSON.
#[wasm_bindgen]
pub fn comparar_voz(objetivo: &str, candidatos_json: &str, umbral: f64) -> String {
    let candidatos: Vec<String> = serde_json::from_str(candidatos_json).unwrap_or_default();
    let refs: Vec<&str> = candidatos.iter().map(|s| s.as_str()).collect();
    serde_json::to_string(&comparar(objetivo, &refs, Some(umbral))).unwrap_or_else(|_| {
        "{\"ok\":false,\"similitud\":0,\"texto\":\"\"}".into()
    })
}

/// Similitud0..1 entre dos textos (sin redondear).
#[wasm_bindgen]
pub fn similitud(a: &str, b: &str) -> f64 {
    picto_logica::comparador::similitud(a, b)
}

/// Normaliza un texto igual que la app (minúsculas, sin acentos ni puntuación).
#[wasm_bindgen]
pub fn normalizar(texto: &str) -> String {
    picto_logica::comparador::normalizar(texto)
}

/// Umbral por nombre («facil»/«normal»/«estricto»); si no existe, el normal.
#[wasm_bindgen]
pub fn umbral_de(nombre: &str) -> f64 {
    picto_logica::comparador::umbral_de(nombre)
}

/* ---------- Cadena de voz: MP3 y secuencia (puerto de js/audio.js, R4) ---------- */

/// Ruta del MP3 de una palabra (`SONIDOS`), con tolerancia a mayúsculas.
/// Si no tiene MP3 → `undefined` (falsy), igual que el null del JS.
#[wasm_bindgen]
pub fn fichero_de(texto: &str) -> Option<String> {
    picto_logica::voz::fichero_de(datos(), texto)
}

/// ¿Tiene la palabra su MP3 incluido? (cadena de reserva de la voz).
#[wasm_bindgen]
pub fn hay_local(texto: &str) -> bool {
    picto_logica::voz::hay_local(datos(), texto)
}

/// Prepara una frase para hablarla palabra por palabra: recorta, quita las
/// vacías y omite cada palabra si la siguiente empieza por ella. Recibe un
/// JSON array de strings y devuelve otro (mismo formato que el JS).
#[wasm_bindgen]
pub fn preparar_secuencia(palabras_json: &str) -> String {
    let lista: Vec<String> = serde_json::from_str(palabras_json).unwrap_or_default();
    let salida = picto_logica::voz::preparar_secuencia(&lista);
    serde_json::to_string(&salida).unwrap_or_else(|_| "[]".into())
}

/// Número de palabras del nivel — para comprobar en el navegador que el
/// wasm cargó los datos (trampas de caché al actualizar).
#[wasm_bindgen]
pub fn tamano_nivel(nivel: &str) -> u32 {
    contenido::vocabulario(datos(), nivel).len() as u32
}

/* ---------- Atención: «copia el patrón» (reglas nuevas en la 0.3.17) ---------- */

/// Patrón de `puntos` puntos distintos sobre una rejilla `lado`×`lado` (como
/// el bloqueo del móvil). Devuelve un `Uint32Array` de puntos numerados fila
/// por fila. `semilla` es u32 (p. ej. `Date.now() % 2**32`): misma semilla →
/// mismo patrón, para que la web y la app no diverjan y para poder testearlo.
#[wasm_bindgen]
pub fn atencion_camino(lado: u32, puntos: u32, semilla: u32) -> Vec<u32> {
    picto_logica::atencion::camino(lado, puntos, semilla as u64)
}

/// ¿El trazo del niño reproduce el del modelo? Se comparan ARISTAS: el mismo
/// patrón dibujado al revés también cuenta. Los dos van como `Uint32Array`.
#[wasm_bindgen]
pub fn atencion_coincide(nino: &[u32], modelo: &[u32]) -> bool {
    picto_logica::atencion::coincide(nino, modelo)
}

/// Siguiente estado del progreso tras UN acierto, como JSON:
/// `{"lado":3,"nivel":1,"hechos":0}` — sube de puntos (3,4,5,7,8,9) y, al
/// terminar la última dificultad, pasa a la rejilla siguiente (3×3 → 4×4).
/// Cuántos aciertos hacen falta para subir lo decide RUST (`POR_NIVEL`).
#[wasm_bindgen]
pub fn atencion_avanzar(lado: u32, nivel: u32, hechos: u32) -> String {
    picto_logica::atencion::avanzar(lado, nivel as usize, hechos).to_string()
}

/// Lo que enseña la barra del ejercicio: `{"puntos":5,"porNivel":3}` (el
/// JavaScript solo lo pinta; la tabla de dificultades vive en Rust).
#[wasm_bindgen]
pub fn atencion_nivel(nivel: u32) -> String {
    picto_logica::atencion::nivel(nivel as usize).to_string()
}

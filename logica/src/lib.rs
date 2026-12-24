/* ============================================================================
   SECCIÓN: LOGICA-PURA (crate `picto-logica`)
   ---------------------------------------------------------------------------
   Qué es: el corazón sin DOM de PictoAmigos, portado desde JavaScript
   (Fase R1 del port a Rust) para que exista UNA sola implementación:

     js/contenido.js  → contenido.rs   (niveles, idDe, buscador, resumen)
     js/mic.js §A     → comparador.rs  (normaliza, Levenshtein, variantes)

   Por qué un crate aparte de `src-tauri`:
     · no depende de Tauri ni de la web → `cargo test` puro y rápido;
     · el crate `wasm/` lo compila para la web (Pages no tiene Rust) y la app
       carga el MISMO wasm, así que app y web hablan con el mismo código.

   Datos: `src/datos/datos.json`, generado por `tools/datos-json.mjs` desde
   `js/data/… .js` (los .js siguen siendo la fuente; ver ese script).

   Reglas (no romper):
     · LA SEMÁNTICA TIENE QUE SER IDÉNTICA a la de los .js originales: son
       pruebas de paridad en `tests/`.
     · Aquí NO hay estado persistido: el nivel/modo/densidad viven en
       localStorage del navegador y se pasan como parámetro.
   ============================================================================ */

pub mod atencion;
pub mod comparador;
pub mod contenido;
pub mod datos;
pub mod voz;

pub use comparador::{comparar, CompararResultado, UMBRALES};
pub use datos::Datos;

use std::sync::OnceLock;

/// Datos cargados una sola vez (280 KB de JSON → se parsean al primer uso).
static DATOS: OnceLock<Datos> = OnceLock::new();

/// Los datos del proyecto, parseados una vez por proceso.
pub fn datos() -> &'static Datos {
    DATOS.get_or_init(Datos::cargar)
}

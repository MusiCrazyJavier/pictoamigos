/* ============================================================================
   SECCIÓN: CONTENIDO (logica/src/contenido.rs)
   ---------------------------------------------------------------------------
   Puerto de `js/contenido.js` (NIVEL-DE-CONTENIDO) a Rust, SIN estado: el
   nivel/modo/densidad siguen viviendo en localStorage del navegador y se
   pasan como parámetro `nivel` (`"basico" | "medio" | "avanzado"`).

   Qué controla (igual que en JS):
     · qué vocabulario está accesible en cada nivel (mapas),
     · `id_de`: de qué pictograma es una palabra (busca en TODOS los mapas),
     · `buscar`: buscador por principio de palabra sin tildes,
     · `niveles_extra`: niveles que se suman al HOME,
     · `resumen`: el texto que enseña Ajustes.

   Reglas que NO se rompen (están en las pruebas de tests/):
     · «los» no tiene pictograma (SIN_PICTO) → devuelve None,
     · Básico sigue siendo exactamente los225 de siempre,
     · si un dato falta, no se rompe nada: se comporta como vacío.
   ============================================================================ */

use crate::datos::{Datos, Id};
use serde::Serialize;
use indexmap::IndexMap;
use std::collections::HashMap;   // (solo para la caché del buscador)
use serde_json::Value;
use std::sync::{Mutex, OnceLock};
use unicode_normalization::UnicodeNormalization;

/// Palabras a las que ARASAAC les asigna un dibujo que NO significa esa
/// palabra. Ejemplo: «los» → id8477 (la marca de PLURAL), no el artículo.
pub const SIN_PICTO: &[&str] = &["los"];

/// Quita tildes y mayúsculas y normaliza los espacios — réplica exacta de
/// `sinTilde()` de js/contenido.js (NFD + quitar U+0300..U+036F: eso también
/// convierte «ñ» en «n», igual que en JavaScript).
pub fn sin_tilde(t: &str) -> String {
    let minus = t.to_lowercase();
    let sin_diacriticos: String = minus
        .nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .collect();
    sin_diacriticos.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Mapas de palabras accesibles en el nivel (el orden importa: gana el primero).
fn mapas<'a>(d: &'a Datos, nivel: &str) -> Vec<&'a IndexMap<String, Id>> {
    let mut lista = vec![&d.pictos];
    if nivel != "basico" {
        lista.push(&d.pictos_medio);
    }
    if nivel == "avanzado" {
        lista.push(&d.catalogo);
    }
    lista
}

/// ID de pictograma de una palabra (en CUALQUIER nivel: idDe no filtra).
pub fn id_de(d: &Datos, palabra: &str) -> Option<Id> {
    if palabra.is_empty() || SIN_PICTO.contains(&palabra) {
        return None;
    }
    // Orden idéntico al JS: PICTOS → PICTOS_MEDIO → CATALOGO.
    for mapa in [&d.pictos, &d.pictos_medio, &d.catalogo] {
        if let Some(id) = mapa.get(palabra) {
            if *id != 0 {
                return Some(*id);
            }
        }
    }
    None
}

/// Niveles que se suman al HOME según el nivel elegido.
pub fn niveles_extra<'a>(d: &'a Datos, nivel: &str) -> Vec<&'a Value> {
    if nivel == "basico" {
        return Vec::new();
    }
    let mut lista: Vec<&Value> = d.niveles_medio.iter().collect();
    if nivel == "avanzado" {
        lista.extend(d.niveles_avanzado.iter());
    }
    lista
}

/// ¿Está disponible el buscador del catálogo completo?
pub fn con_buscador(d: &Datos, nivel: &str) -> bool {
    nivel == "avanzado" && (d.hay_catalogo() || d.hay_medio())
}

/// (clave sin tilde, palabra) de todo el vocabulario accesible. Se cachea
/// por nivel: son ~14 000 entradas y el buscador lo pide en cada tecla.
fn vocabulario_cached(d: &Datos, nivel: &str) -> Vec<(String, String)> {
    static CACHE: OnceLock<Mutex<HashMap<String, Vec<(String, String)>>>> = OnceLock::new();
    let cache = CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let mut guard = cache.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(v) = guard.get(nivel) {
        return v.clone();
    }
    let mut lista = Vec::new();
    for mapa in mapas(d, nivel) {
        for palabra in mapa.keys() {
            lista.push((sin_tilde(palabra), palabra.clone()));
        }
    }
    guard.insert(nivel.to_string(), lista.clone());
    lista
}

/// Resultado del buscador: MISMA forma JSON que en el JS (`{palabra, id}`),
/// para que el wasm no tenga que re-formatear nada.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Entrada {
    pub palabra: String,
    pub id: Option<Id>,
}

/// Buscador: coincide por principio de palabra (sin tildes, sin mayúsculas).
/// El id puede ser None (SIN_PICTO).
pub fn buscar(d: &Datos, nivel: &str, texto: &str, max: usize) -> Vec<Entrada> {
    let q = sin_tilde(texto);
    if q.chars().count() < 2 {
        return Vec::new();
    }
    let tope = if max == 0 { 60 } else { max };
    let mut encontrados = Vec::new();
    for (clave, palabra) in vocabulario_cached(d, nivel) {
        if !clave.starts_with(&q) {
            continue;
        }
        let id = id_de(d, &palabra);
        encontrados.push(Entrada { palabra, id });
        if encontrados.len() >= tope {
            break;
        }
    }
    encontrados
}

/// Vocabulario accesible, como (clave, palabra) — para pruebas y para el JS.
pub fn vocabulario(d: &Datos, nivel: &str) -> Vec<(String, String)> {
    vocabulario_cached(d, nivel)
}

/// Texto que enseña Ajustes (réplica literal de `resumen()` en JS).
pub fn resumen(d: &Datos, nivel: &str) -> String {
    let basico = d.pictos.len();
    let medio = d.pictos_medio.len();
    let avan = d.catalogo.len();
    if nivel == "basico" {
        format!("Nivel Básico: {basico} palabras con su voz incluida.")
    } else if nivel == "medio" {
        format!(
            "Nivel Medio: {} palabras con su voz incluida ({} de siempre + {} nuevas) y {} niveles nuevos.",
            basico + medio,
            basico,
            medio,
            d.niveles_medio.len()
        )
    } else {
        format!(
            "Nivel Avanzado: {} palabras, todas con su voz incluida. \
             Solo se descargan las imágenes del catálogo que no vengan en el paquete.",
            basico + medio + avan
        )
    }
}

/// Opción del selector de Ajustes (id, nombre y nota para el adulto).
#[derive(Debug, Clone, Serialize)]
pub struct Opcion {
    pub id: &'static str,
    pub nombre: &'static str,
    pub nota: &'static str,
}

/// Las tres opciones del ajuste de contenido.
pub fn opciones() -> &'static [Opcion] {
    static OPCIONES: [Opcion; 3] = [
        Opcion {
            id: "basico",
            nombre: "Básico",
            nota: "El contenido de siempre: los niveles que ya trae la app, con su voz incluida.",
        },
        Opcion {
            id: "medio",
            nombre: "Medio",
            nota: "Añade niveles nuevos con las palabras más útiles de ARASAAC. También suenan con la voz de la app.",
        },
        Opcion {
            id: "avanzado",
            nombre: "Avanzado",
            nota: "Añade un buscador con el resto del catálogo de ARASAAC. Su voz y su pictograma van incluidos en la app.",
        },
    ];
    &OPCIONES
}

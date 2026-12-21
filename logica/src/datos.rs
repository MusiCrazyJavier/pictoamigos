/* ============================================================================
   SECCIÓN: DATOS (logica/src/datos.rs)
   ---------------------------------------------------------------------------
   Carga `datos.json`, que genera tools/datos-json.mjs desde `js/data/… .js`
   (evaluados en el MISMO orden que index.html, así que PICTOS ya viene
   FUSIONADO con los del cuerpo, igual que lo ve el navegador).

   Se parsea UNA sola vez por proceso (280 KB). Los campos que la lógica no
   usa (FRASES, EMOCIONES, PREDICTIVO…) se ignoran: serde descarta lo que no
   conoce, así que este struct puede crecer sin tocar el JSON.
   ============================================================================ */

use indexmap::IndexMap;
use serde::Deserialize;

const JSON: &str = include_str!("datos/datos.json");

/// Identificador de pictograma tal y como viene en los datos (número).
pub type Id = u64;

#[derive(Debug, Default, Deserialize)]
pub struct Datos {
    /// Básico + cuerpo (`Object.assign` en cuerpo.js):225 entradas.
    #[serde(rename = "PICTOS", default)]
    pub pictos: IndexMap<String, Id>,
    /// Nivel Medio (~1 784 palabras).
    #[serde(rename = "PICTOS_MEDIO", default)]
    pub pictos_medio: IndexMap<String, Id>,
    /// Catálogo completo de ARASAAC (~11 473 palabras).
    #[serde(rename = "CATALOGO", default)]
    pub catalogo: IndexMap<String, Id>,
    /// Los10 niveles nuevos del nivel Medio.
    #[serde(rename = "NIVELES_MEDIO", default)]
    pub niveles_medio: Vec<serde_json::Value>,
    /// El nivel extra de Avanzado («Comunicación»).
    #[serde(rename = "NIVELES_AVANZADO", default)]
    pub niveles_avanzado: Vec<serde_json::Value>,
    /// MP3 incluidos (palabra → fichero). VACÍO desde la E3 (sin MP3); lo
    /// rellena la Fase E2 con las excepciones de voz. Ver `voz.rs`.
    #[serde(rename = "SONIDOS", default)]
    pub sonidos: IndexMap<String, String>,
    /// El mismo mapa en minúsculas, para tolerar mayúsculas (lo construye
    /// `cargar`; en el JS se reconstruía si cambiaba el tamaño del mapa).
    #[serde(skip)]
    pub sonidos_minus: IndexMap<String, String>,
}

impl Datos {
    /// Parsea el JSON incluido en el binario. Si el fichero está mal, esto
    /// falla fuerte y pronto (mejor que arrancar con el contenido vacío).
    pub fn cargar() -> Self {
        let mut datos: Self = serde_json::from_str(JSON).expect(
            "logica/src/datos/datos.json inválido: regenera con `node tools/datos-json.mjs`",
        );
        datos.sonidos_minus = datos
            .sonidos
            .iter()
            .map(|(k, v)| (k.to_lowercase(), v.clone()))
            .collect();
        datos
    }

    /// ¿Hay catálogo completo? Equivale a `!!window.CATALOGO` en el navegador.
    /// (Un objeto vacío también sería truthy en JS; en la práctica el catálogo
    /// tiene ~11 473 entradas, así que «vacío» y «ausente» dan igual.)
    pub fn hay_catalogo(&self) -> bool {
        !self.catalogo.is_empty()
    }

    /// Equivale a `!!window.PICTOS_MEDIO` en el navegador.
    pub fn hay_medio(&self) -> bool {
        !self.pictos_medio.is_empty()
    }
}

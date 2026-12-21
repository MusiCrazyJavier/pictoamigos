/* ============================================================================
   SECCIÓN: VOZ-MP3 (logica/src/voz.rs)
   ---------------------------------------------------------------------------
   Puerto de la parte PURA de `js/audio.js` (Fase R4): lo que se puede decidir
   sin tocar el navegador. La reproducción (`<audio>`, speechSynthesis, los
   timers de la secuencia) SE QUEDA en JavaScript: son APIs del navegador.

   Qué hay aquí (y por qué importa para la Fase E2):
     · fichero_de  — qué MP3 le corresponde a una palabra (SONIDOS). Es
       JUSTAMENTE el código que E2 tocará con las excepciones de voz (palabras
       que KittenTTS pronuncia mal y se sustituyen por audio pregrabado).
     · hay_local   — si esa palabra tiene MP3 incluido (cadena de reserva).
     · preparar_secuencia — cómo se trocea una frase en palabras reproducibles:
       recorta, quita vacías y OMITE la palabra si la siguiente empieza por
       ella (evita «dolor dolor de pecho»; mínimo4 letras para no cortar
       «el»/«un»).

   Sin estado: el mapa SONIDOS viene de datos.json (se regenera con
   `node tools/datos-json.mjs`) y el índice de minúsculas se construye al
   cargar (en el JS se reconstruía si cambiaba el tamaño del mapa).
   ============================================================================ */

use crate::datos::Datos;

/** Ruta del MP3 de una palabra (`SONIDOS`), con tolerancia a mayúsculas.
 *  Réplica de `ficheroDe()` de js/audio.js. */
pub fn fichero_de(datos: &Datos, texto: &str) -> Option<String> {
    let t = texto.trim();
    if t.is_empty() {
        return None;
    }
    if let Some(f) = datos.sonidos.get(t) {
        return Some(f.clone());
    }
    datos.sonidos_minus.get(&t.to_lowercase()).cloned()
}

/** ¿Tiene esta palabra su MP3 incluido? (replica `hayLocal()`). */
pub fn hay_local(datos: &Datos, texto: &str) -> bool {
    fichero_de(datos, texto).is_some()
}

/** Prepara una frase para `hablarSecuencia`: recorta, quita las vacías y
 *  omite cada palabra si la SIGUIENTE empieza por ella — así «dolor de
 *  pecho» no se reproduce como «dolor dolor de pecho». El mínimo de4 letras
 *  evita cortar partículas como «el» o «un».
 *  Réplica del filtro de `hablarSecuencia()` en js/audio.js. */
pub fn preparar_secuencia(palabras: &[String]) -> Vec<String> {
    let limpias: Vec<String> = palabras
        .iter()
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
        .collect();

    let mut salida: Vec<String> = Vec::with_capacity(limpias.len());
    for (i, p) in limpias.iter().enumerate() {
        let sig = limpias.get(i + 1);
        let omitir = p.chars().count() >= 4
            && sig.map(|s| s.to_lowercase().starts_with(&p.to_lowercase())).unwrap_or(false);
        if !omitir {
            salida.push(p.clone());
        }
    }
    salida
}

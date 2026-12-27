/* ============================================================================
   SECCIÓN: COMPARADOR-DE-VOZ (logica/src/comparador.rs)
   ---------------------------------------------------------------------------
   Puerto de la sección A de `js/mic.js`: normaliza lo que entendió el
   reconocedor y lo compara con la palabra que el niño debía decir.

   Reproduce EXACTO el algoritmo del JS (las pruebas de tests/ lo comprueban
   contra los mismos casos):
     1) igualdad exacta, con o sin muletillas →1,00
     2) la palabra está dentro de la frase ("es un león") →0,95
     3) variantes: cifras ("8" para "ocho") y sinónimos ("pescado" para "pez")
     4) similitud letra por letra (Levenshtein) y palabra por palabra

   Umbrales (UMBRALES en js/mic.js): fácil0,5 · normal0,6 · estricto0,8.
   ============================================================================ */

use serde::Serialize;
use unicode_normalization::UnicodeNormalization;

/// Umbrales de aceptación por exigencia (mismas claves que en el JS).
pub const UMBRALES: [(&str, f64); 3] = [("facil", 0.5), ("normal", 0.6), ("estricto", 0.8)];

/// Umbral por nombre; si el nombre no existe, el normal (0,6).
pub fn umbral_de(nombre: &str) -> f64 {
    UMBRALES
        .iter()
        .find(|(n, _)| *n == nombre)
        .map(|(_, v)| *v)
        .unwrap_or(0.6)
}

/// Minúsculas + sin acentos + «ñ» a «n» + sin puntuación + espacios simples.
/// Réplica de `normalizar()` de js/mic.js.
pub fn normalizar(t: &str) -> String {
    let minus = t.to_lowercase();
    let sin_diacriticos: String = minus
        .nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .collect();
    // En JS se hace `.replace(/ñ/g,"n")` después de quitar diacríticos (que ya
    // descompone la ñ); se mantiene por si acaso, es inofensivo.
    let sin_enye = sin_diacriticos.replace('ñ', "n");
    let limpio: String = sin_enye
        .chars()
        .map(|c| {
            if c.is_ascii_lowercase() || c.is_ascii_digit() || c.is_whitespace() {
                c
            } else {
                ' '
            }
        })
        .collect();
    limpio.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Distancia de Levenshtein por caracteres (en JS, por índices UTF-16: para
/// el español de la app dan el mismo resultado).
fn levenshtein(a: &str, b: &str) -> usize {
    let x: Vec<char> = a.chars().collect();
    let y: Vec<char> = b.chars().collect();
    if x == y {
        return 0;
    }
    let (m, n) = (x.len(), y.len());
    if m == 0 {
        return n;
    }
    if n == 0 {
        return m;
    }
    let mut prev: Vec<usize> = (0..=n).collect();
    for i in 1..=m {
        let mut fila = vec![i];
        for j in 1..=n {
            let sustitucion = prev[j - 1] + usize::from(x[i - 1] != y[j - 1]);
            fila.push((prev[j] + 1).min(fila[j - 1] + 1).min(sustitucion));
        }
        prev = fila;
    }
    prev[n]
}

/// Similitud0..1 entre dos textos (1 = igual). Réplica de `similitud()`.
pub fn similitud(a: &str, b: &str) -> f64 {
    let x = normalizar(a);
    let y = normalizar(b);
    if x.is_empty() && y.is_empty() {
        return 1.0;
    }
    if x.is_empty() || y.is_empty() {
        return 0.0;
    }
    if x == y {
        return 1.0;
    }
    let largo = x.chars().count().max(y.chars().count());
    1.0 - levenshtein(&x, &y) as f64 / largo as f64
}

/// Muletillas que el niño puede añadir sin que deban impedir el acierto.
const MULETILLAS: [&str; 26] = [
    "el", "la", "los", "las", "un", "una", "unos", "unas", "es", "son", "yo", "tu", "me", "dame",
    "por", "favor", "numero", "num", "muy", "bien", "a", "de", "en", "con", "para", "que",
];

/// Quita las muletillas de un texto YA normalizado.
fn sin_relleno(t: &str) -> String {
    t.split(' ')
        .filter(|p| !p.is_empty() && !MULETILLAS.contains(p))
        .collect::<Vec<_>>()
        .join(" ")
}

/// Variantes aceptadas por palabra (cifras y sinónimos) — mismo contenido que
/// `VARIANTES` en js/mic.js. Para añadir más, aquí y allá.
const VARIANTES: &[(&str, &[&str])] = &[
    ("uno", &["1"]),
    ("dos", &["2"]),
    ("tres", &["3"]),
    ("cuatro", &["4"]),
    ("cinco", &["5"]),
    ("seis", &["6"]),
    ("siete", &["7"]),
    ("ocho", &["8"]),
    ("nueve", &["9"]),
    // «diez»: Vosk lo transcribe como «y es» (medido con la batería de voces
    // del autor). Sin estas variantes, el niño decía la palabra bien y el
    // motor la reprobaba.
    ("diez", &["10", "y es", "yes", "dies"]),
    ("pez", &["pescado"]),
    ("perro", &["perrito", "cachorro"]),
    ("gato", &["gatito", "michi"]),
    ("plátano", &["banana"]),
    ("león", &["leoncito"]),
    ("niño", &["nenito"]),
    ("niña", &["nenita"]),
    // Nombres de las letras (SECCIÓN: ABECEDARIO): el micrófono compara contra
    // el NOMBRE («be», «zeta»…). Homófonos del español y formas que devuelve
    // el reconocedor (mismo contenido que VARIANTES en la referencia congelada).
    ("a", &["ha"]),
    ("be", &["ve", "b", "v"]),
    ("ce", &["se", "c"]),
    ("de", &["d"]),
    ("e", &["he"]),
    ("efe", &["f"]),
    ("ge", &["je", "g", "j"]),
    ("hache", &["ache", "h"]),
    ("i", &["y", "hi"]),
    ("jota", &["j"]),
    ("ka", &["ca", "k"]),
    ("ele", &["l"]),
    ("eme", &["m"]),
    ("ene", &["n"]),
    ("eñe", &["ñ", "ene"]),
    ("o", &["oh"]),
    ("pe", &["p"]),
    ("cu", &["ku", "q"]),
    ("erre", &["ere", "r"]),
    ("ese", &["s"]),
    ("te", &["t"]),
    ("u", &["hu"]),
    ("uve", &["v", "ube"]),
    ("uve doble", &["doble uve", "doble u", "doble ve", "w"]),
    ("equis", &["x"]),
    ("ye", &["lle", "y", "i griega", "y griega"]),
    ("zeta", &["ceta", "z", "theta"]),
];

/// Variantes normalizadas de una palabra (obj = normalizar(objetivo)).
fn variantes_de(objetivo: &str, obj: &str) -> Vec<String> {
    let entrada = VARIANTES
        .iter()
        .find(|(k, _)| *k == objetivo)
        .or_else(|| VARIANTES.iter().find(|(k, _)| *k == obj));
    entrada
        .map(|(_, v)| v.iter().map(|s| normalizar(s)).collect())
        .unwrap_or_default()
}

/// Resultado de la comparación (mismos campos que el objeto del JS).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CompararResultado {
    pub ok: bool,
    pub similitud: f64,
    pub texto: String,
}

/// Compara la palabra objetivo con lo que el navegador/modelo entendió.
/// `candidatos`: las hipótesis del reconocedor (una o varias).
/// `umbral`: si es None se usa el normal (0,6), como en el JS.
pub fn comparar(objetivo: &str, candidatos: &[&str], umbral: Option<f64>) -> CompararResultado {
    let umbral = umbral.unwrap_or(0.6);
    let obj = normalizar(objetivo);
    let obj_limpio = {
        let limpio = sin_relleno(&obj);
        if limpio.is_empty() {
            obj.clone()
        } else {
            limpio
        }
    };
    let vars = variantes_de(objetivo, &obj);

    let mut mejor = 0.0f64;
    let mut mejor_texto = String::new();

    for crudo in candidatos {
        if crudo.is_empty() {
            continue;
        }
        let t = normalizar(crudo);
        if t.is_empty() {
            continue;
        }
        let t_limpio = sin_relleno(&t);
        let mut s = 0.0f64;

        //1) igualdad exacta, con o sin muletillas
        if t == obj || t == obj_limpio || t_limpio == obj || t_limpio == obj_limpio {
            s = 1.0;
        }
        //2) la palabra está dentro de la frase ("es un león")
        else if obj_limpio.chars().count() >= 3
            && (t.contains(&obj_limpio) || t_limpio.contains(&obj_limpio))
        {
            s = 0.95;
        }
        //3) variantes: cifras y sinónimos
        for v in &vars {
            if v.is_empty() {
                continue;
            }
            let coincide = (t == *v || t_limpio == *v)
                || (v.chars().count() > 2 && (t.contains(v.as_str()) || t_limpio.contains(v.as_str())));
            if coincide {
                s = s.max(0.95);
                break;
            }
        }
        //4) similitud letra por letra y palabra por palabra
        s = s.max(similitud(&obj, &t)).max(similitud(&obj_limpio, &t_limpio));
        for palabra in t_limpio.split(' ') {
            if palabra.chars().count() >= 3 {
                s = s
                    .max(similitud(&obj, palabra))
                    .max(similitud(&obj_limpio, palabra));
            }
        }

        if s > mejor {
            mejor = s;
            mejor_texto = crudo.to_string();
        }
    }

    CompararResultado {
        ok: mejor >= umbral,
        similitud: (mejor * 100.0).round() / 100.0,
        texto: mejor_texto,
    }
}

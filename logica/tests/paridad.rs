/* ============================================================================
   SECCIÓN: PARIDAD (logica/tests/paridad.rs)
   ---------------------------------------------------------------------------
   Comprueba que el puerto a Rust da EXACTAMENTE lo mismo que el JavaScript
   original, que sigue siendo la fuente de verdad (la web y la app lo usan).

   `golden.json` lo genera `node tools/paridad.mjs` ejecutando los .js REALES
   (contenido.js y la sección del comparador de mic.js) con el motor de
   JavaScript. Si algún día se cambia la lógica de los .js, se regenera el oro
   y este test dirá si Rust se ha quedado atrás.

   Regenerar el oro:   node tools/paridad.mjs
   Ejecutar:          cd logica && cargo test
   ============================================================================ */

use picto_logica::{comparar, contenido, datos};
use serde_json::Value;

fn oro() -> Value {
    serde_json::from_str(include_str!("golden.json"))
        .expect("logica/tests/golden.json ilegible: regenera con `node tools/paridad.mjs`")
}

/// Comparación con tolerancia para los f64 (los enteros y textos van exactos).
fn mismo_f64(a: f64, b: f64) -> bool {
    (a - b).abs() < 1e-9
}

#[test]
fn id_de_coincide_con_el_javascript() {
    let d = datos();
    let g = oro();
    let casos = g["contenido"]["idDe"].as_array().expect("idDe ausente");
    assert!(casos.len() >= 10, "pocos casos de idDe: ¿se regeneró el oro?");
    for caso in casos {
        let palabra = caso[0].as_str().unwrap();
        let esperado = &caso[1];
        let obtenido = serde_json::to_value(contenido::id_de(d, palabra)).unwrap();
        assert_eq!(&obtenido, esperado, "idDe({palabra:?})");
    }
}

#[test]
fn buscador_coincide_con_el_javascript() {
    let d = datos();
    let g = oro();
    for caso in g["contenido"]["buscar"].as_array().expect("buscar ausente") {
        let nivel = caso[0].as_str().unwrap();
        let texto = caso[1].as_str().unwrap();
        let esperado = &caso[2];
        let obtenido = serde_json::to_value(contenido::buscar(d, nivel, texto, 10)).unwrap();
        assert_eq!(&obtenido, esperado, "buscar({nivel:?}, {texto:?})");
    }
}

#[test]
fn resumen_niveles_y_vocabulario_coinciden() {
    let d = datos();
    let g = oro()["contenido"].clone();

    for caso in g["resumen"].as_array().unwrap() {
        let nivel = caso[0].as_str().unwrap();
        assert_eq!(contenido::resumen(d, nivel), caso[1].as_str().unwrap(),
                   "resumen({nivel:?})");
    }
    for caso in g["nivelesExtra"].as_array().unwrap() {
        let nivel = caso[0].as_str().unwrap();
        assert_eq!(contenido::niveles_extra(d, nivel).len(), caso[1].as_u64().unwrap() as usize,
                   "nivelesExtra({nivel:?})");
    }
    for caso in g["conBuscador"].as_array().unwrap() {
        let nivel = caso[0].as_str().unwrap();
        assert_eq!(contenido::con_buscador(d, nivel), caso[1].as_bool().unwrap(),
                   "conBuscador({nivel:?})");
    }
    for caso in g["vocabulario"].as_array().unwrap() {
        let nivel = caso[0].as_str().unwrap();
        assert_eq!(contenido::vocabulario(d, nivel).len(), caso[1].as_u64().unwrap() as usize,
                   "vocabulario({nivel:?}).len()");
    }
}

#[test]
fn comparador_coincide_con_el_javascript() {
    let g = oro();
    let casos = g["comparador"]["comparar"].as_array().expect("comparar ausente");
    assert!(casos.len() >= 20, "pocos casos de comparar");
    for caso in casos {
        let objetivo = caso[0].as_str().unwrap();
        let candidatos: Vec<&str> = caso[1]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_str().unwrap_or(""))
            .collect();
        let umbral = caso[2].as_f64().expect("umbral ausente");
        let esperado = &caso[3];
        let obtenido = comparar(objetivo, &candidatos, Some(umbral));
        let obt = serde_json::to_value(&obtenido).unwrap();
        assert_eq!(obt["ok"], esperado["ok"], "comparar({objetivo:?}).ok");
        assert!(mismo_f64(obt["similitud"].as_f64().unwrap(),
                          esperado["similitud"].as_f64().unwrap()),
                "comparar({objetivo:?}, {candidatos:?}): similitud {} vs {}",
                obt["similitud"], esperado["similitud"]);
        assert_eq!(obt["texto"], esperado["texto"], "comparar({objetivo:?}).texto");
    }
}

#[test]
fn normalizar_y_similitud_coinciden() {
    let g = oro()["comparador"].clone();
    for caso in g["normalizar"].as_array().unwrap() {
        let entrada = caso[0].as_str().unwrap();
        assert_eq!(picto_logica::comparador::normalizar(entrada),
                   caso[1].as_str().unwrap(),
                   "normalizar({entrada:?})");
    }
    // sinTilde (contenido.js) es distinto de normalizar (mic.js): sin
    // puntuación pero conservando la ñ… no: NFD también la descompone.
    assert_eq!(contenido::sin_tilde("Água"), "agua");
    assert_eq!(contenido::sin_tilde("  HOLA   mundo "), "hola mundo");
    for caso in g["similitud"].as_array().unwrap() {
        let a = caso[0].as_str().unwrap();
        let b = caso[1].as_str().unwrap();
        let esperado = caso[2].as_f64().unwrap();
        let obtenido = picto_logica::comparador::similitud(a, b);
        assert!(mismo_f64(obtenido, esperado),
                "similitud({a:?}, {b:?}) = {obtenido} vs {esperado}");
    }
}

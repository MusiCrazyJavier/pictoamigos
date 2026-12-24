/* ============================================================================
   SECCIÓN: TESTS-ATENCION (logica/tests/atencion.rs)
   ---------------------------------------------------------------------------
   Pruebas de las reglas del ejercicio «copia el patrón»: que el patrón generado
   es válido (longitud, sin repetir, dentro de la rejilla), que la comparación
   es por aristas (al revés cuenta, otra traza no) y que la progresión sube de
   puntos y de rejilla como pidió el autor (3,4,5,7,8,9 · 2-3 por nivel ·
   3×3 y luego 4×4).
   ============================================================================ */

use picto_logica::atencion::{avanzar, camino, coincide, nivel, NIVELES_PUNTOS, POR_NIVEL, REJILLAS};

#[test]
fn el_patron_tiene_los_puntos_pedidos_sin_repetir_y_dentro_de_la_rejilla() {
    for &lado in &REJILLAS {
        for &puntos in &NIVELES_PUNTOS {
            let c = camino(lado, puntos, 42);
            assert_eq!(
                c.len() as u32,
                puntos,
                "rejilla {lado}×{lado}, {puntos} puntos: salieron {}",
                c.len()
            );
            let mut visto = std::collections::HashSet::new();
            for &p in &c {
                assert!(p < lado * lado, "punto {p} fuera de la rejilla {lado}");
                assert!(visto.insert(p), "el punto {p} se repite");
            }
        }
    }
}

#[test]
fn la_misma_semilla_da_el_mismo_patron() {
    assert_eq!(camino(3, 5, 7), camino(3, 5, 7));
    assert_eq!(camino(4, 8, 1234), camino(4, 8, 1234));
}

#[test]
fn en_una_3x3_de_9_puntos_se_usan_todos() {
    // El nivel máximo del3×3 usa LOS NUEVE puntos: el generador no se atasca.
    let c = camino(3, 9, 1);
    let mut ordenado = c.clone();
    ordenado.sort_unstable();
    assert_eq!(ordenado, (0..9).collect::<Vec<_>>());
}

#[test]
fn el_trazo_al_reves_cuenta_pero_otro_no() {
    let modelo = [0u32, 1, 4, 8];
    let al_reves = [8u32, 4, 1, 0]; // mismo trazo, al revés → sí
    let otra_traza = [0u32, 4, 1, 8]; // mismos puntos, otras aristas → no
    assert!(coincide(&al_reves, &modelo));
    assert!(!coincide(&otra_traza, &modelo));
    // longitud distinta → no
    assert!(!coincide(&[0, 1, 4], &modelo));
    // sin aristas (un solo punto) → no
    assert!(!coincide(&[3], &[3]));
}

#[test]
fn la_progresion_sube_de_puntos_y_de_rejilla() {
    // hechos1 de3 → sigue en el mismo nivel
    let s = avanzar(3, 0, 1);
    assert_eq!(s["hechos"].as_u64(), Some(2));
    assert_eq!(s["nivel"].as_u64(), Some(0));
    assert_eq!(s["lado"].as_u64(), Some(3));

    // hechos2 de3 → completa el nivel
    let s = avanzar(3, 0, 2);
    assert_eq!(s["hechos"].as_u64(), Some(0));
    assert_eq!(s["nivel"].as_u64(), Some(1));

    // al terminar la ÚLTIMA dificultad se pasa a la rejilla siguiente
    let s = avanzar(3, NIVELES_PUNTOS.len() - 1, 2);
    assert_eq!(s["lado"].as_u64(), Some(4));
    assert_eq!(s["nivel"].as_u64(), Some(0));

    // en la última rejilla (4×4) se queda girando en la última dificultad
    let s = avanzar(4, NIVELES_PUNTOS.len() - 1, 2);
    assert_eq!(s["lado"].as_u64(), Some(4));
    assert_eq!(s["nivel"].as_u64(), Some(0));
}

#[test]
fn el_nivel_expone_puntos_y_por_nivel() {
    assert_eq!(nivel(0)["puntos"].as_u64(), Some(NIVELES_PUNTOS[0] as u64));
    assert_eq!(nivel(4)["puntos"].as_u64(), Some(NIVELES_PUNTOS[4] as u64));
    assert_eq!(nivel(4)["porNivel"].as_u64(), Some(POR_NIVEL as u64));
    // fuera de rango se queda en el último (el juego gira ahí)
    assert_eq!(nivel(99)["puntos"].as_u64(), Some(*NIVELES_PUNTOS.last().unwrap() as u64));
}

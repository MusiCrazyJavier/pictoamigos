/* ============================================================================
   PRUEBAS DE VOZ (logica/tests/voz.rs) — Fase R4
   ---------------------------------------------------------------------------
   SONIDOS está VACÍO desde la E3 (no hay MP3 en el paquete), así que las
   pruebas construyen un mapa sintético: eso es exactamente lo que hará la
   Fase E2 cuando añada las excepciones de voz (palabras que KittenTTS
   pronuncia mal y se sustituyen por audio pregrabado).
   ============================================================================ */

use picto_logica::datos::Datos;
use picto_logica::voz;

/// Datos de prueba: un mapa SONIDOS como el que rellenará E2.
fn datos_de_prueba() -> Datos {
    let mut d = Datos::default();
    for (k, v) in [
        ("agua", "agua.mp3"),
        ("Agua", "agua.mp3"),          // clave con mayúscula (tolerancia)
        ("cepillarse los dientes", "cepillarse.mp3"),
        ("   ", "nunca.mp3"),          // clave hueca: se ignora al buscar
    ] {
        d.sonidos.insert(k.to_string(), v.to_string());
    }
    d.sonidos_minus = d
        .sonidos
        .iter()
        .map(|(k, v)| (k.to_lowercase(), v.clone()))
        .collect();
    d
}

#[test]
fn fichero_de_busca_exacto_y_por_minusculas() {
    let d = datos_de_prueba();
    assert_eq!(voz::fichero_de(&d, "agua"), Some("agua.mp3".into()));
    assert_eq!(voz::fichero_de(&d, "Agua"), Some("agua.mp3".into()), "tolerancia a mayúsculas");
    assert_eq!(voz::fichero_de(&d, "  agua  "), Some("agua.mp3".into()), "recorta espacios");
    assert_eq!(
        voz::fichero_de(&d, "cepillarse los dientes"),
        Some("cepillarse.mp3".into())
    );
    assert_eq!(voz::fichero_de(&d, "luna"), None, "sin MP3 → None (reserva)");
    assert_eq!(voz::fichero_de(&d, ""), None);
    assert_eq!(voz::fichero_de(&d, "   "), None);
}

#[test]
fn hay_local_es_fichero_de_en_booleano() {
    let d = datos_de_prueba();
    assert!(voz::hay_local(&d, "agua"));
    assert!(voz::hay_local(&d, "AGUA"));
    assert!(!voz::hay_local(&d, "luna"));
    assert!(!voz::hay_local(&d, ""));
    // El paquete actual (E3) está SIN MP3: nada tiene audio incluido.
    let real = picto_logica::datos();
    assert!(!voz::hay_local(&real, "agua"), "SONIDOS debería estar vacío hasta E2");
}

#[test]
fn secuencia_quita_vacias_y_recorta() {
    let limpiar = |v: &[&str]| -> Vec<String> {
        voz::preparar_secuencia(&v.iter().map(|s| s.to_string()).collect::<Vec<_>>())
    };
    assert_eq!(limpiar(&[]), Vec::<String>::new());
    assert_eq!(limpiar(&[""]), Vec::<String>::new(), "las vacías se van");
    assert_eq!(limpiar(&["  ", "hola"]), vec!["hola".to_string()], "se recortan");
    assert_eq!(
        limpiar(&["sol", "luna"]),
        vec!["sol".to_string(), "luna".to_string()],
        "palabras normales se quedan tal cual"
    );
}

#[test]
fn secuencia_omite_la_que_la_siguiente_repite() {
    let limpiar = |v: &[&str]| -> Vec<String> {
        voz::preparar_secuencia(&v.iter().map(|s| s.to_string()).collect::<Vec<_>>())
    };
    // «dolor dolor de pecho» → la frase ya lleva «dolor» dentro
    assert_eq!(
        limpiar(&["dolor", "dolor de pecho"]),
        vec!["dolor de pecho".to_string()]
    );
    // OJO: el mínimo de4 letras evita partir partículas («el» no se quita
    // aunque «elefante» empiece por él).
    assert_eq!(limpiar(&["el", "elefante"]), vec!["el".to_string(), "elefante".to_string()]);
    // Mayúsculas: la comparación es sin distinguir mayúsculas
    assert_eq!(
        limpiar(&["Dolor", "dolor de pecho"]),
        vec!["dolor de pecho".to_string()]
    );
    // Si NO es prefijo, se quedan las dos
    assert_eq!(limpiar(&["sol", "luna"]), vec!["sol".to_string(), "luna".to_string()]);
}

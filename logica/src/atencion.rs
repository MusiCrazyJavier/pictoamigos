/* ============================================================================
   SECCIÓN: ATENCION (logica/src/atencion.rs) — «copia el patrón»
   ---------------------------------------------------------------------------
   Qué es: las REGLAS del ejercicio de atención y concentración (petición del
   autor, v0.3.17): dos cuadros de puntos, uno con el patrón dibujado y otro
   en blanco; el niño toca los puntos —como el patrón de bloqueo del móvil—
   y hay que reproducir el mismo trazo.

   Por qué vive AQUÍ y no en el JS de la pantalla: es la primera pantalla que
   se hace siguiendo la preferencia «RUST PRIMERO» de AGENTS. Aquí está todo
   lo que es REGLA pura (generar el patrón, decidir si ha acertado, subir de
   nivel) con sus pruebas; en `js/screens.js` solo queda el DOM: pintar los
   puntos, leer los clics y enseñar el verde/rojo.

   Decisiones de diseño (petición del autor):
     · la dificultad es el número de PUNTOS que une el patrón, en la secuencia
       3, 4, 5, 7, 8, 9 (el 6 se salta) y **2 o 3 ejercicios por nivel**;
     · rejilla **3×3** por donde se empieza («nivel básico») y después **4×4**,
       con la misma mecánica;
     · se puede saltar a cualquier punto libre (como el bloqueo del móvil),
       con preferencia por los vecinos para que el trazo no salga hecho un
       garabato.
   ============================================================================ */

/// Dificultades en orden: puntos que une el patrón (el 6 se salta).
pub const NIVELES_PUNTOS: [u32; 6] = [3, 4, 5, 7, 8, 9];

/// Rejillas en orden de dificultad: se empieza en la primera.
pub const REJILLAS: [u32; 2] = [3, 4];

/// Ejercicios que hay que acertar para subir de dificultad. El autor pidió
/// «2 o 3 por nivel»; se queda en 3 (más práctica). Como constante de AQUÍ,
/// el JavaScript no decide la regla: solo la lee para enseñarla.
pub const POR_NIVEL: u32 = 3;

/// Puntos que une el patrón en el nivel `nivel` (si se pasa del final, se
/// queda en el último: es donde gira el juego cuando ya se ha terminado todo).
pub fn puntos_de_nivel(nivel: usize) -> u32 {
    *NIVELES_PUNTOS
        .get(nivel)
        .unwrap_or(&NIVELES_PUNTOS[NIVELES_PUNTOS.len() - 1])
}

/// Lo que enseña la barra de estado del ejercicio: `{"puntos":5,"porNivel":3}`.
pub fn nivel(nivel: usize) -> serde_json::Value {
    serde_json::json!({ "puntos": puntos_de_nivel(nivel), "porNivel": POR_NIVEL })
}

/// Pseudoaleatorio determinista (LCG de Knuth): misma semilla → mismo patrón.
/// Así la web y la app no divergen y las pruebas pueden fijar la semilla.
fn siguiente(semilla: &mut u64) -> u32 {
    *semilla = semilla
        .wrapping_mul(6364136223846793005)
        .wrapping_add(1442695040888963407);
    (*semilla >> 33) as u32
}

/// ¿Está `b` en la vecindad de `a` (las 8 direcciones) en una rejilla de
/// lado `lado`? Los puntos van numerados fila por fila desde 0.
fn vecino(lado: u32, a: u32, b: u32) -> bool {
    let (ca, ra) = (a % lado, a / lado);
    let (cb, rb) = (b % lado, b / lado);
    let dr = ra.abs_diff(rb);
    let dc = ca.abs_diff(cb);
    dr <= 1 && dc <= 1 && !(dr == 0 && dc == 0)
}

/// Camino de `puntos` puntos DISTINTOS sobre una rejilla `lado`×`lado`.
///
/// Nunca se atasca: en cada paso se prefiere un vecino libre y, si no lo hay,
/// cualquier punto libre. Por eso también llega al final cuando el patrón usa
/// todos los puntos (p. ej. 9 de 9 en una 3×3).
pub fn camino(lado: u32, puntos: u32, semilla: u64) -> Vec<u32> {
    let lado = lado.max(2);
    let total = (lado * lado) as usize;
    let objetivo = (puntos as usize).clamp(2, total);
    let mut s = semilla as u64 | 1;

    let mut libres: Vec<u32> = (0..total as u32).collect();
    let i0 = (siguiente(&mut s) as usize) % libres.len();
    let mut salida = vec![libres.swap_remove(i0)];

    while salida.len() < objetivo {
        let actual = *salida.last().unwrap();
        let vecinos: Vec<usize> = libres
            .iter()
            .enumerate()
            .filter(|(_, &p)| vecino(lado, actual, p))
            .map(|(i, _)| i)
            .collect();
        let i = if vecinos.is_empty() {
            (siguiente(&mut s) as usize) % libres.len()
        } else {
            vecinos[(siguiente(&mut s) as usize) % vecinos.len()]
        };
        salida.push(libres.swap_remove(i));
    }
    salida
}

/// Aristas de un camino, normalizadas (la menor primero) para poder comparar.
fn aristas(p: &[u32]) -> Vec<(u32, u32)> {
    p.windows(2)
        .map(|w| (w[0].min(w[1]), w[0].max(w[1])))
        .collect()
}

/// ¿El trazo del niño reproduce el del modelo? Se comparan ARISTAS: el mismo
/// patrón dibujado al revés también cuenta (y no vale una arista de más).
pub fn coincide(nino: &[u32], modelo: &[u32]) -> bool {
    if nino.len() != modelo.len() || nino.len() < 2 {
        return false;
    }
    let mut a = aristas(nino);
    let mut b = aristas(modelo);
    a.sort_unstable();
    b.sort_unstable();
    a == b
}

/// Siguiente estado del progreso tras UN acierto.
///
///   · `hechos` aciertos en el nivel actual; al llegar a `POR_NIVEL` sube.
///   · al pasar de la última dificultad se pasa a la REJILLA SIGUIENTE
///     (3×3 → 4×4) y vuelve a empezar por 3 puntos.
///   · en la última rejilla se queda girando en la última dificultad.
pub fn avanzar(lado: u32, nivel: usize, hechos: u32) -> serde_json::Value {
    let mut nivel = nivel;
    let mut hechos = hechos + 1;
    let mut lado = lado;
    if hechos >= POR_NIVEL {
        hechos = 0;
        nivel += 1;
        if nivel >= NIVELES_PUNTOS.len() {
            nivel = 0;
            lado = REJILLAS.iter().copied().find(|&r| r > lado).unwrap_or(lado);
        }
    }
    serde_json::json!({ "lado": lado, "nivel": nivel, "hechos": hechos })
}

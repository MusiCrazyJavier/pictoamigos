/* ============================================================================
   SECCIÓN: VOZ-LOCAL  (src-tauri/src/voz.rs) — Fase E1b
   ---------------------------------------------------------------------------
   KittenTTS 2 Nano es int4 · Sofia como motor de voz LOCAL de la app
   (~9,4 MB embebidos en el binario, en vez de los 189 MB de MP3: es la
   Fase E «Voz sin MP3»). Licencia Apache-2.0 (ver modelos/kitten-tts/LEEME.md).

   Flujo (el contrato EXACTO está documentado en tools/fonemas.py):
     JS (FONEMAS) → chunks de tokens [0]+ids+[10,0] → este módulo →
     ONNX int4 (input_ids/speed/style) → waveform + durations →
     recorte por energía + fades + pausa entre chunks →
     [recorte de PORTADOR si el texto está en window.PORTADORES] → WAV 16 bits.

   Por qué así:
   - Los fonemas van PRECALCULADOS en js/data/fonemas.js (espeak-ng es-419
     solo al compilar): la app no carga espeak ni en WebKit ni en Android.
   - El modelo entra con include_bytes! (commit_from_memory): sin rutas de
     recursos, sirve igual en Windows/Linux/macOS/Android.
   - La sesión se crea UNA vez (Mutex en el Estado de Tauri): cargar cuesta
     ~2 s, sintetizar ~0,2 s por palabra (RTF ~0,18 medido en el spike
     src-tauri/examples/kitten_spike.rs).

   Registro: lib.rs → .manage(VozLocal::nueva()) + generate_handler.
   ========================================================================== */

use ort::{
    inputs,
    session::{builder::GraphOptimizationLevel, Session},
    value::Tensor,
};
use std::sync::Mutex;
use tauri::State;

/// Frecuencia del modelo (config.json: "sample_rate": 24000).
const HZ: usize = 24_000;
/// Pausa entre chunks — model.py: `GAP_S = 0.15`.
const GAP_MUESTRAS: usize = HZ * 15 / 100;
/// Filas del vector de estilo (voices_es.npz: (510, 256)).
const FILAS_ESTILO: usize = 510;
/// Dimensión del estilo por fila.
const ESTILO_DIM: usize = 256;
/// Ventana de medición de energía:2,5 ms (60 muestras a24 kHz).
const VENTANA: usize = HZ * 25 / 1000;
/// Umbral de «aquí empieza la habla». Medido con `tools/auditar-recorte.py`
/// sobre las473 palabras del vocabulario. OJO con la medida: el patrón de
/// «habla audible» tiene que ser MÁS SENSIBLE que el umbral que se evalúa,
/// o la auditoría es circular y siempre dice «0 palabras» (así pasó: con el
/// patrón en0,5 % —el mismo que se evaluaba— el resumen decía0).
/// Patrón de la auditoría: en v0.3.15–v0.3.25 era 0,05 % (13× sobre el
/// ruido); desde v0.3.26 es 0,007 % (`0.00007`), que sigue por encima del
/// ruido del silencio inicial del modelo (medido: máx0,0039 %) y es más
/// sensible que el umbral vigente.
///   ·5 % (lo viejo): se perdía el arranque en143 palabras (30 %), hasta
///     170 ms — y los peores eran las «f» (fuerte170, fuego165, fruta165),
///     porque la «f» es fricativa y arranca despacio. «perro» perdía55 ms de
///     la explosión de la «p» → se oía «fero».
///   ·0,5 %: dañaba20 palabras (4,2 %), hasta57,5 ms — «su» se perdía47,5 ms
///     de su /s/ y sonaba igual que «tú» (reportado por el autor).
///   ·0,1 %: todavía dañaba94 palabras (19,9 %), hasta90 ms («él»): el arranque
///     de las vocales es muy tranquilo y ese umbral se lo comía.
///   ·0,05 % (v0.3.15–v0.3.25, con el patrón de entonces): daba 0 pérdidas
///     frente al habla «audible», pero en las letras sueltas aún se comía el
///     ataque suave (ver abajo).
///   ·0,01 % (v0.3.26; antes 0,05 % = 0,0005): en las LETRAS SUELTAS del
///     Abecedario el modelo arranca con un ataque/aire suave de 0,02–0,1 %
///     del pico durante 80–180 ms (medido: «pe»/«te»/«equis» lo tenían debajo
///     del 0,05 % y se perdía → «se corta mucho en las letras simples»). Con
///     0,01 % queda 2,56× por encima del ruido máximo (0,0039 %) y se conserva
///     ese arranque.
const UMBRAL: f32 = 0.0001;
/// Respiro que se conserva antes y después del habla:30 ms.
const MARGEN: usize = HZ * 3 / 100;
/// Recorte de PORTADOR (v0.3.27): las letras y palabras de una sílaba se
/// sintetizan dentro de una frase portadora («la letra, ge» / «dime... sol»)
/// y la app reproduce solo el ÚLTIMO bloque de habla tras la pausa. Mismos
/// valores que `recortePortador` en js/voz-worker.js (si cambia uno, cambian
/// los dos).
/// · VENTANA_PORTADOR: 60 muestras = 2,5 ms.
/// · UMBRAL_PORTADOR: 1 % del pico (con el 4 % del primer intento se comía la
///   fricativa /x/ de «ge» y sonaba «que»; lo oyó el autor).
/// · HUECO_PORTADOR: 18 ventanas = 45 ms por debajo del umbral: la pausa del
///   portador (con «dime... X» —tres puntos— separa en todas; con coma no).
/// · MARGEN_PORTADOR: 30 ms de respiro; FADE_PORTADOR: 4 ms.
const VENTANA_PORTADOR: usize = HZ / 400;      // 60 muestras = 2,5 ms
const UMBRAL_PORTADOR: f32 = 0.01;
const HUECO_PORTADOR: usize = 18;              // ventanas (45 ms)
const MARGEN_PORTADOR: usize = HZ * 30 / 1000;
const FADE_PORTADOR: usize = HZ * 4 / 1000;
/// Nivel de voz: media objetivo en dBFS. Medido con ffmpeg sobre los MP3 de
/// Piper (`tools/voces-ejemplo/…`): **media −15,1 dB · pico −0,4 dB**; el
/// modelo local salía a media ≈ −22 dB → **7 dB más bajo**, que es el
/// «está muy bajo» que se oye. (Ver `normalizar`.)
const NIVEL_DB: f32 = -15.5;
/// Rodilla del limitador suave y su techo (−1 dBFS): por debajo de la rodilla
/// la señal no se toca (sin distorsión); por encima se comprime con `tanh` para
/// poder subir el nivel SIN saturar al pasar a16 bits.
const RODILLA: f32 = 0.6;
const TECHO: f32 = 0.891;

/// Pesos int4 embebidos (8,4 MB) — opset 21, necesita ORT ≥ 1.20.
const ONNX: &[u8] = include_bytes!("../../modelos/kitten-tts/kitten_tts_2_nano_es_int4.onnx");
/// Estilo de Sofia en crudo: (510, 256) float32 little-endian (522 KB).
const ESTILO: &[u8] = include_bytes!("../../modelos/kitten-tts/sofia-style.bin");

/// Lo que comparte el Estado de Tauri: entorno + sesión (todo perezoso).
pub struct VozLocal(Mutex<Option<Maquina>>);

struct Maquina {
    _entorno: ort::environment::Environment,
    sesion: Session,
}

impl VozLocal {
    pub fn nueva() -> Self {
        Self(Mutex::new(None))
    }

    /// Crea la sesión en la primera llamada y ejecuta `f` con ella.
    fn con_sesion<T>(&self, f: impl FnOnce(&mut Session) -> Result<T, String>) -> Result<T, String> {
        let mut guard = self.0.lock().map_err(|e| format!("bloqueo de voz: {e}"))?;
        if guard.is_none() {
            let entorno = ort::init()
                .build()
                .map_err(|e| format!("entorno ONNX: {e}"))?;
            let sesion = Session::builder(&entorno)
                .map_err(|e| format!("builder: {e}"))?
                .with_optimization_level(GraphOptimizationLevel::Level3)
                .map_err(|e| format!("optimización: {e}"))?
                .with_intra_threads(2)
                .map_err(|e| format!("hilos: {e}"))?
                .commit_from_memory(ONNX)
                .map_err(|e| format!("carga del modelo (¿ORT < 1.20?): {e}"))?;
            *guard = Some(Maquina { _entorno: entorno, sesion });
        }
        let m = guard.as_mut().expect("máquina de voz recién creada");
        f(&mut m.sesion)
    }
}

/// Fila `i` del estilo de Sofia, leída de los bytes en crudo.
fn estilo_fila(i: usize) -> Result<Vec<f32>, String> {
    let bytes_por_fila = ESTILO_DIM * 4;
    let ini = i * bytes_por_fila;
    let slice = ESTILO
        .get(ini..ini + bytes_por_fila)
        .ok_or_else(|| format!("estilo: fila {i} fuera de rango"))?;
    Ok(slice
        .chunks_exact(4)
        .map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]]))
        .collect())
}

/// Inferencia de UN chunk + el post-procesado de model.py::_chunk
/// (clip, recorte del silencio, fades de ~5 ms). Ver `postproceso`.
fn chunk(sesion: &mut Session, tok: &[i64], velocidad: f32) -> Result<Vec<f32>, String> {
    let fila = tok.len().saturating_sub(1).min(FILAS_ESTILO - 1);
    let estilo = estilo_fila(fila)?;

    let ids = Tensor::from_array(([1usize, tok.len()], tok.to_vec()))
        .map_err(|e| format!("input_ids: {e}"))?;
    let st = Tensor::from_array(([1usize, ESTILO_DIM], estilo))
        .map_err(|e| format!("style: {e}"))?;
    let sp = Tensor::from_array(([1usize], vec![velocidad]))
        .map_err(|e| format!("speed: {e}"))?;

    let salidas = sesion
        .run(inputs!["input_ids" => ids, "style" => st, "speed" => sp])
        .map_err(|e| format!("inferencia: {e}"))?;

    // `durations` ya NO se usa: el recorte mide la energía real (ver
    // `postproceso`). Se sigue pidiendo al modelo porque es su salida natural.
    let (_fw, wav) = salidas["waveform"]
        .try_extract_tensor::<f32>()
        .map_err(|e| format!("waveform: {e}"))?;
    let _dur = salidas["durations"]
        .try_extract_tensor::<i64>()
        .map_err(|e| format!("durations: {e}"))?;

    Ok(postproceso(wav))
}

/// `[inicio, fin)` de la franja donde HAY HABLA, medida por energía.
///
/// Se buscan las primeras y últimas ventanas de 2,5 ms cuyo RMS supera
/// `UMBRAL` del pico (exigiendo DOS ventanas seguidas al empezar, para no confundir un
/// clic suelto con el arranque de la palabra). Si no hay nada por encima del
/// umbral (silencio puro) se devuelve el audio entero.
fn limite_habla(w: &[f32]) -> (usize, usize) {
    let n = w.len() / VENTANA;
    if n == 0 {
        return (0, w.len());
    }
    let rms: Vec<f32> = (0..n)
        .map(|i| {
            let t = &w[i * VENTANA..(i + 1) * VENTANA];
            (t.iter().map(|x| x * x).sum::<f32>() / VENTANA as f32).sqrt()
        })
        .collect();
    let pico = rms.iter().copied().fold(0.0f32, f32::max);
    if !pico.is_finite() || pico <= 0.0 {
        return (0, w.len());
    }
    let umbral = pico * UMBRAL;

    let mut ini = None;
    for i in 0..n {
        if rms[i] > umbral && (i + 1 == n || rms[i + 1] > umbral) {
            ini = Some(i);
            break;
        }
    }
    let Some(ini) = ini else { return (0, w.len()) };
    let mut fin = ini;
    for i in ini..n {
        if rms[i] > umbral {
            fin = i + 1;
        }
    }
    (ini * VENTANA, (fin * VENTANA).min(w.len()))
}

/// Clip + recorte del silencio + fades de ~5 ms.
///
/// POR QUÉ NO SE USA `durations` (como hace `kittenml/model.py::_chunk`): el
/// modelo se equivoca en la pausa inicial y el recorte `(dur[0]−1)·spf` se
/// comía la PRIMERA LETRA. Medido en «azul» (24 kHz): `dur[0]` =19 frames =
/// **475 ms** de silencio, pero la «a» **empieza a310 ms** y pica a370-390 ms →
/// nosotros cortábamos a450 ms y se perdían310 ms de sonido: «azul» sonaba
/// «zul», «negro» → «egro», «su» → «u» (peor cuanto más corta la palabra).
///
/// La referencia lo esquiva con `keep_start` en el primer chunk, pero eso
/// deja ~300 ms de silencio delante de CADA palabra, que en una app AAC se
/// nota como retraso al tocar el pictograma. Aquí se mide el silencio real
/// (`limite_habla`) y se corta SOLO eso, dejando `MARGEN` ms de respiro: ni se
/// pierde la primera letra ni se esperan los300 ms.
///
/// La cola se mide igual (antes iba por `dur[-1]`): comprobado que ahí sí hay
/// silencio puro, pero así no depende de que el modelo acierte.
fn postproceso(wav: &[f32]) -> Vec<f32> {
    let mut w: Vec<f32> = wav.iter().map(|x| x.clamp(-1.0, 1.0)).collect();
    let (ini, fin) = limite_habla(&w);
    let ini = ini.saturating_sub(MARGEN);
    let fin = (fin + MARGEN).min(w.len());
    if ini < fin && fin - ini > VENTANA * 4 {
        w = w[ini..fin].to_vec();
    }

    // Fades de ~5 ms (model.py: f = min(120, len // 8)).
    let f = std::cmp::min(120, w.len() / 8);
    let n = w.len();
    for i in 0..f {
        let g = i as f32 / f as f32;
        w[i] *= g;
        w[n - 1 - i] *= g;
    }
    w
}

/// Recorta el wav al ÚLTIMO bloque de habla (la letra/palabra del portador).
/// Réplica exacta de `recortePortador` en js/voz-worker.js.
///
/// Se mide la energía por ventanas de 2,5 ms; se busca la última ventana por
/// encima de `UMBRAL_PORTADOR` del pico y se retrocede hasta encontrar un
/// hueco de más de `HUECO_PORTADOR` ventanas por debajo del umbral (la pausa
/// del portador). Se conserva `MARGEN_PORTADOR` a cada lado y se aplican
/// fades de `FADE_PORTADOR`. Si no hay hueco, devuelve el wav entero.
fn recorte_portador(w: &[f32]) -> Vec<f32> {
    let v = VENTANA_PORTADOR;
    let n = w.len() / v;
    if n == 0 {
        return w.to_vec();
    }
    let rms: Vec<f32> = (0..n)
        .map(|i| {
            let t = &w[i * v..(i + 1) * v];
            (t.iter().map(|x| x * x).sum::<f32>() / v as f32).sqrt()
        })
        .collect();
    let pico = rms.iter().copied().fold(0.0f32, f32::max);
    if !pico.is_finite() || pico <= 0.0 {
        return w.to_vec();
    }
    let u = pico * UMBRAL_PORTADOR;
    let Some(fin) = (0..n).rev().find(|&i| rms[i] > u) else {
        return w.to_vec();
    };
    let mut ini = 0usize;
    let mut corriendo = 0usize;
    for i in (0..=fin).rev() {
        if rms[i] <= u {
            corriendo += 1;
            if corriendo > HUECO_PORTADOR {
                ini = (i + corriendo).min(fin);
                break;
            }
        } else {
            corriendo = 0;
            ini = i;
        }
    }
    let a0 = (ini * v).saturating_sub(MARGEN_PORTADOR);
    let b0 = ((fin + 1) * v + MARGEN_PORTADOR).min(w.len());
    if b0 <= a0 {
        return w.to_vec();
    }
    let mut y = w[a0..b0].to_vec();
    let f = FADE_PORTADOR.min(y.len() / 8);
    if f > 0 {
        let m = y.len();
        for i in 0..f {
            let g = i as f32 / f as f32;
            y[i] *= g;
            y[m - 1 - i] *= g;
        }
    }
    y
}

/// Sube la voz hasta `NIVEL_DB` de media, con limitador suave a `TECHO`.
///
/// Se aplica a la frase COMPLETA (ya unidos los chunks): así todas las
/// palabras salen al mismo nivel y no hay «bombeo» entre una y otra.
fn normalizar(w: &mut [f32]) {
    if w.len() < VENTANA {
        return;
    }
    let rms = (w.iter().map(|x| x * x).sum::<f32>() / w.len() as f32).sqrt();
    if !rms.is_finite() || rms <= 1e-6 {
        return;                               // silencio: no se toca
    }
    let objetivo = 10f32.powf(NIVEL_DB / 20.0);
    let g = (objetivo / rms).clamp(0.1, 40.0);
    for s in w.iter_mut() {
        let a = (s.abs() * g).min(1e6);
        // Por debajo de la rodilla: ganancia lineal (sin distorsión).
        // Por encima: tanh → nunca pasa de TECHO.
        let a = if a <= RODILLA {
            a
        } else {
            RODILLA + (TECHO - RODILLA) * ((a - RODILLA) / (TECHO - RODILLA)).tanh()
        };
        *s = if *s < 0.0 { -a } else { a };
    }
}

/// WAV mono16 bits a 24 kHz (lo reproduce el mismo <audio> que los MP3).
fn wav16(m: &[f32]) -> Vec<u8> {
    let datos = (m.len() as u32) * 2;
    let mut out = Vec::with_capacity(44 + datos as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + datos).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());      // PCM
    out.extend_from_slice(&1u16.to_le_bytes());      // mono
    out.extend_from_slice(&(HZ as u32).to_le_bytes());
    out.extend_from_slice(&((HZ as u32) * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&datos.to_le_bytes());
    for s in m {
        out.extend_from_slice(&((s.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes());
    }
    out
}

/// Comando Tauri: `sintetizar(chunks, velocidad, recortar) -> WAV bytes`.
/// `recortar` = true para los textos de `window.PORTADORES` (letras/palabras de
/// una sílaba que se sintetizan con portador: se recorta la frase y queda solo
/// la letra/palabra; ver `recorte_portador`).
/// `chunks` los calcula JS desde js/data/fonemas.js (texto → [[ids], …]).
/// Si falla, el JS reserva a MP3 → voz del sistema (cadena de siempre).
#[tauri::command]
pub fn sintetizar(
    chunks: Vec<Vec<i64>>,
    velocidad: f32,
    recortar: Option<bool>,
    voz: State<VozLocal>,
) -> Result<Vec<u8>, String> {
    let vel = if velocidad.is_finite() && (0.25..=4.0).contains(&velocidad) {
        velocidad
    } else {
        1.0
    };

    let mut todo: Vec<f32> = Vec::new();
    for (i, tok) in chunks.iter().enumerate() {
        if tok.len() < 4 {
            continue;                       // [0, x, 10, 0] es lo mínimo útil
        }
        let w = voz.con_sesion(|s| chunk(s, tok, vel))?;
        if i > 0 && !todo.is_empty() {
            todo.extend(std::iter::repeat_n(0.0f32, GAP_MUESTRAS));
        }
        todo.extend(w);
    }
    if todo.is_empty() {
        return Err("sin fonemas para sintetizar".into());
    }
    if recortar.unwrap_or(false) {
        todo = recorte_portador(&todo);     // dejar solo la letra/palabra
    }
    normalizar(&mut todo);                  // nivel de Piper (ver NIVEL_DB)
    Ok(wav16(&todo))
}

/// Comando Tauri: `calentar` — crea la sesión ONNX SIN sintetizar nada.
///
/// Lo llama la pantalla de carga (SECCIÓN: PRECARGA-VOZ en js/main.js). La
/// sesión se creaba de forma perezosa en el PRIMER `sintetizar`, así que la
/// primera palabra del niño esperaba ~2 s cargando el modelo de9,4 MB; ahora
/// ese tiempo se paga mientras el niño todavía está mirando la pantalla de
/// carga. Idéntico en la web con `js/voz-worker.js` (mensaje "calentar").
#[tauri::command]
pub fn calentar(voz: State<VozLocal>) -> Result<(), String> {
    voz.con_sesion(|_| Ok(()))
}

/* ---- Pruebas (headless: cargan el modelo de verdad, ~3 s) ---------------- */
#[cfg(test)]
mod pruebas {
    use super::*;

    /// «ˈola» — los mismos tokens que tools/fonemas.py y fonemas.js.
    const HOLA: [i64; 7] = [0, 156, 57, 54, 43, 10, 0];

    #[test]
    fn sintetiza_desde_memoria() {
        let voz = VozLocal::nueva();
        let wav = voz
            .con_sesion(|s| chunk(s, &HOLA, 1.0))
            .expect("el ONNX int4 debe correr desde memoria");
        // «hola» dura ~0,5-1,4 s a 24 kHz: exige al menos0,25 s
        assert!(wav.len() > HZ / 4, "muy corto: {} muestras", wav.len());
        assert!(wav.iter().all(|x| x.is_finite()), "valores no finitos");
        let pico = wav.iter().fold(0f32, |a, b| a.max(b.abs()));
        assert!(pico > 0.01, "audio en silencio (pico {pico})");
    }

    #[test]
    fn el_wav_tiene_cabecera_correcta() {
        let w = wav16(&[0.0, 0.5, -0.5, 1.0, -1.0]);
        assert_eq!(&w[0..4], b"RIFF");
        assert_eq!(&w[8..12], b"WAVE");
        assert_eq!(&w[36..40], b"data");
        assert_eq!(w.len(), 44 + 5 * 2);
        // muestra i = byte44 + i*2: la3ª (1,0) →32767 y la1ª (0,5) →16383
        assert_eq!(i16::from_le_bytes([w[44], w[45]]), 0);
        assert_eq!(i16::from_le_bytes([w[46], w[47]]), 16383);
        assert_eq!(i16::from_le_bytes([w[50], w[51]]), 32767);
    }

    /// RMS de un tramo (para las aserciones de nivel).
    fn rms(w: &[f32]) -> f32 {
        if w.is_empty() {
            return 0.0;
        }
        (w.iter().map(|x| x * x).sum::<f32>() / w.len() as f32).sqrt()
    }

    #[test]
    fn postproceso_clip_y_silencio_puro() {
        let mut wav = vec![0.0f32; 32400];
        wav[0] = 2.0;                       // fuera de rango: se recorta a1,0
        let w = postproceso(&wav);
        assert!(!w.is_empty());
        assert!(w.iter().all(|x| x.is_finite() && x.abs() <= 1.0));
        assert!(w[0].abs() <= 1.0, "el2,0 tenía que haberse recortado");
    }

    /// LA PRUEBA DEL BUG: silencio de310 ms, luego la «a» (como en «azul»,
    /// medido con el modelo de verdad), y un `dur[0]` que miente diciendo que
    /// el silencio dura475 ms. El recorte viejo cortaba a450 ms y se comía la
    /// letra; el nuevo tiene que conservarla entera.
    #[test]
    fn postproceso_conserva_la_primera_letra() {
        let (sil, tono) = (310 * HZ / 1000, 250 * HZ / 1000);
        let mut wav = vec![0.0f32; sil + tono + 400 * HZ / 1000];
        for (i, s) in wav[sil..sil + tono].iter_mut().enumerate() {
            *s = 0.3 * (i as f32 * 0.15).sin();
        }
        let w = postproceso(&wav);

        // el corte cae MARGEN ms antes del habla → los20 ms iniciales son
        // silencio (con el recorte viejo aquí habría sonido a tope)
        assert!(rms(&w[..HZ / 50]) < 0.01, "no quedó respiro al empezar");
        // y el tono está: hay habla en el primer centésimo de segundo
        assert!(rms(&w[HZ / 50..HZ / 5]) > 0.01, "SE COMIÓ LA PRIMERA LETRA");
        // la cola de silencio también se fue (400 ms → ~30 ms de margen)
        assert!(w.len() < wav.len() - 300 * HZ / 1000, "no cortó la cola");
    }

    /// v0.3.26: en las letras simples el modelo arranca con un ataque suave
    /// (0,02–0,1 % del pico durante 80–180 ms). Con UMBRAL 0,05 % se cortaba
    /// («se corta mucho en las letras simples»); con 0,01 % debe conservarse.
    #[test]
    fn postproceso_conserva_el_arranque_suave() {
        let (silencio, suave, fuerte) = (100 * HZ / 1000, 100 * HZ / 1000, 200 * HZ / 1000);
        let mut wav = vec![0.0f32; silencio + suave + fuerte + 200 * HZ / 1000];
        for (i, s) in wav[silencio..silencio + suave].iter_mut().enumerate() {
            *s = 0.0002 * (i as f32 * 0.2).sin();
        }
        for (i, s) in wav[silencio + suave..silencio + suave + fuerte].iter_mut().enumerate() {
            *s = 0.4 * (i as f32 * 0.15).sin();
        }
        let w = postproceso(&wav);
        // El preludio suave va del 100 al 200 ms del audio crudo; con el viejo
        // 0,05 % el corte empezaba en 170 ms y se perdía casi entero. Ahora
        // empieza en 70 ms: en el tramo 50..100 ms del recortado tiene que
        // estar el preludio suave, NO ya el golpe fuerte (que entra a 130 ms).
        let ini = 50 * HZ / 1000;
        let fin = 100 * HZ / 1000;
        let r = rms(&w[ini..fin]);
        assert!(r > 0.00005 && r < 0.005,
                "arranque suave perdido (rms {r})");
        assert!(rms(&w[150 * HZ / 1000..250 * HZ / 1000]) > 0.05,
                "el golpe fuerte no está donde toca");
    }

    /// v0.3.27: «ge» dentro de «la letra... ge» → el recorte del portador
    /// deja solo la letra (tras la pausa) y conserva la fricativa /x/ porque
    /// el umbral es 1 % del pico (no el 4 % que sonaba «que»).
    #[test]
    fn recorte_portador_deja_solo_la_letra_ge() {
        const LETRA_GE: [i64; 19] = [0, 54, 43, 16, 54, 156, 47, 62, 125, 43,
                                      4, 4, 4, 16, 66, 156, 47, 10, 0];
        let voz = VozLocal::nueva();
        let w = voz
            .con_sesion(|s| chunk(s, &LETRA_GE, 1.0))
            .expect("sintetizar la frase portadora");
        let antes = w.len() / 24;
        let r = recorte_portador(&w);
        let despues = r.len() / 24;
        assert!(antes > 1200, "frase portadora demasiado corta: {antes} ms");
        assert!(despues > 150 && despues < 520,
                "el corte debería ser solo la letra: {despues} ms");
        assert!(r.iter().all(|x| x.is_finite()));
    }

    /// v0.3.28: «ce» dentro de «la letra... ce». Con coma la pausa era de solo
    /// 30 ms (el preludio de la /s/ se la comía) y el corte se remontaba hasta
    /// «tra» → sonaba «tra ce»; con puntos suspensivos la pausa es de ~240 ms
    /// y el corte queda en solo «ce» (~440 ms) a cualquier velocidad.
    #[test]
    fn recorte_portador_deja_solo_la_letra_ce() {
        const LETRA_CE: [i64; 19] = [0, 54, 43, 16, 54, 156, 47, 62, 125, 43,
                                      4, 4, 4, 16, 61, 156, 47, 10, 0];
        let voz = VozLocal::nueva();
        let w = voz
            .con_sesion(|s| chunk(s, &LETRA_CE, 1.0))
            .expect("sintetizar la frase portadora");
        let antes = w.len() / 24;
        let r = recorte_portador(&w);
        let despues = r.len() / 24;
        assert!(antes > 1200, "frase portadora demasiado corta: {antes} ms");
        assert!(despues > 150 && despues < 520,
                "el corte debería ser solo «ce»: {despues} ms");
        assert!(r.iter().all(|x| x.is_finite()));
    }

    /// Recorte de portador con señal sintética: dos "palabras" separadas por
    /// una pausa; solo debe quedar la última (el tono de 400 Hz, no el de 300).
    #[test]
    fn recorte_portador_con_senal_sintetica() {
        let mut w: Vec<f32> = Vec::new();
        let hz = HZ as f32;
        for i in 0..HZ * 200 / 1000 {
            w.push(0.3 * (2.0 * std::f32::consts::PI * 300.0 * i as f32 / hz).sin());
        }
        w.extend(std::iter::repeat_n(0.0f32, HZ * 120 / 1000));
        for i in 0..HZ * 150 / 1000 {
            w.push(0.3 * (2.0 * std::f32::consts::PI * 400.0 * i as f32 / hz).sin());
        }
        w.extend(std::iter::repeat_n(0.0f32, HZ * 100 / 1000));
        let r = recorte_portador(&w);
        let min = HZ * 145 / 1000;
        let max = HZ * 215 / 1000;
        assert!(r.len() >= min && r.len() <= max,
                "longitud {} fuera de [{min}, {max}]", r.len());
        let cruces = r.windows(2).filter(|p| (p[0] >= 0.0) != (p[1] >= 0.0)).count();
        assert!(cruces > 100,
                "pocos cruces ({cruces}): ¿se coló el portador de 300 Hz?");
    }

    #[test]
    fn normaliza_al_nivel_objetivo_sin_saturar() {
        // tono tranquilo: la ganancia no toca la rodilla → nivel exacto
        let mut w: Vec<f32> = (0..HZ)
            .map(|i| 0.05 * (i as f32 * 0.05).sin())
            .collect();
        let antes = rms(&w);
        normalizar(&mut w);
        let db = 20.0 * rms(&w).log10();
        assert!((db - NIVEL_DB).abs() < 0.5, "nivel {db:.1} dB, esperado {NIVEL_DB}");
        assert!(20.0 * antes.log10() < db, "tenía que subir");
        let pico = w.iter().fold(0f32, |a, b| a.max(b.abs()));
        assert!(pico <= TECHO + 1e-4, "pico {pico} se pasa del techo");

        // pico enorme (cresta altísima): el limitador tiene que sujetarlo
        let mut v = vec![0.0f32; HZ];
        for s in v.iter_mut().take(60) {
            *s = 1.0;
        }
        normalizar(&mut v);
        let pico = v.iter().fold(0f32, |a, b| a.max(b.abs()));
        assert!(pico <= TECHO + 1e-4, "el limitador no sujetó: {pico}");

        // silencio puro: no se toca (no hay nada que subir)
        let mut z = vec![0.0f32; HZ];
        normalizar(&mut z);
        assert!(z.iter().all(|x| *x == 0.0));
    }

    /// Con el modelo de verdad: «azul» (los tokens de fonemas.js).
    #[test]
    fn la_primera_letra_de_azul_sobrevive() {
        // [0] + a,z,u,l + [10,0]  (js/data/fonemas.js)
        let azul: [i64; 8] = [0, 43, 61, 156, 63, 54, 10, 0];
        let voz = VozLocal::nueva();
        let w = voz
            .con_sesion(|s| chunk(s, &azul, 0.95))
            .expect("el ONNX debe sintetizar «azul»");
        // Medido: en crudo la «a» empieza a310 ms y con el UMBRAL de 0,01 %
        // (v0.3.26) el recorte arranca antes y conserva el ataque suave: la
        // parte fuerte aparece dentro del primer cuarto de segundo.
        assert!(rms(&w[..HZ / 50]) < 0.01, "sin respiro: podría haber comido la «a»");
        assert!(
            rms(&w[HZ / 50..HZ / 4]) > 0.01,
            "la «a» de azul no aparece en el primer cuarto de segundo ({} mues.)",
            w.len()
        );
        let pico = w.iter().fold(0f32, |a, b| a.max(b.abs()));
        assert!(pico <= TECHO + 1e-3, "pico {pico}: el nivel no se limitó");
    }

}

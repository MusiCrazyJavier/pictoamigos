/* ============================================================================
   SECCIÓN: VOZ-LOCAL  (src-tauri/src/voz.rs) — Fase E1b
   ---------------------------------------------------------------------------
   KittenTTS 2 Nano es int4 · Sofia como motor de voz LOCAL de la app
   (~9,4 MB embebidos en el binario, en vez de los 189 MB de MP3: es la
   Fase E «Voz sin MP3»). Licencia Apache-2.0 (ver modelos/kitten-tts/LEEME.md).

   Flujo (el contrato EXACTO está documentado en tools/fonemas.py):
     JS (FONEMAS) → chunks de tokens [0]+ids+[10,0] → este módulo →
     ONNX int4 (input_ids/speed/style) → waveform + durations →
     recorte por durations + fades + pausa entre chunks → WAV 16 bits.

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
/// (clip, recorte lead/trail según durations, fades de ~5 ms).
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

    let (_fw, wav) = salidas["waveform"]
        .try_extract_tensor::<f32>()
        .map_err(|e| format!("waveform: {e}"))?;
    let (_fd, dur) = salidas["durations"]
        .try_extract_tensor::<i64>()
        .map_err(|e| format!("durations: {e}"))?;

    Ok(postproceso(wav, dur))
}

fn postproceso(wav: &[f32], dur: &[i64]) -> Vec<f32> {
    if dur.is_empty() {
        return wav.to_vec();
    }
    let mut w: Vec<f32> = wav.iter().map(|x| x.clamp(-1.0, 1.0)).collect();

    // Recorte de los silencios que el modelo pone al principio y al final.
    let total: i64 = dur.iter().sum();
    let spf = ((w.len() as i64) / total.max(1)).max(1) as usize;
    let lead = ((dur[0] - 1).max(0) as usize).saturating_mul(spf);
    let trail = ((dur[dur.len() - 1] - 1).max(0) as usize).saturating_mul(spf);
    if lead + trail + spf < w.len() {
        let fin = w.len() - trail;
        w = w[lead..fin].to_vec();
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

/// Comando Tauri: `sintetizar(chunks, velocidad) -> WAV bytes`.
/// `chunks` los calcula JS desde js/data/fonemas.js (texto → [[ids], …]).
/// Si falla, el JS reserva a MP3 → voz del sistema (cadena de siempre).
#[tauri::command]
pub fn sintetizar(
    chunks: Vec<Vec<i64>>,
    velocidad: f32,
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
    Ok(wav16(&todo))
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

    #[test]
    fn postproceso_recorta_y_no_revienta() {
        // duraciones de7 frames como las que devolvió el spike de Rust
        let mut wav = vec![0.0f32; 32400];
        wav[0] = 2.0;                       // fuera de rango: se recorta
        let dur = vec![4i64, 1, 1, 1, 1, 1, 1];
        let w = postproceso(&wav, &dur);
        assert!(!w.is_empty());
        assert!(w.iter().all(|x| x.is_finite() && x.abs() <= 1.0));
        // el primer sample (2,0) se habría recortado en el lead
        assert!(w[0].abs() <= 1.0);
    }
}

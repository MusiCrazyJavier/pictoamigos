//! Prueba de la Fase E1b: ¿corre `kitten_tts_2_nano_es_int4.onnx` desde Rust?
//!
//! Uso:  cd src-tauri && cargo run --example kitten_spike [--release]
//!
//! Comprueba el contrato entero de tools/fonemas.py (cabecera): tokens
//! [0]+ids+[10,0] → ONNX int4 (input_ids/speed/style) → wav. Si esto pasa,
//! el comando `sintetizar` de la app es factible tal cual.

use ort::{inputs, session::{builder::GraphOptimizationLevel, Session}, value::Tensor};
use std::path::PathBuf;
use std::time::Instant;

fn raiz() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("src-tauri debe estar en la raíz")
        .to_path_buf()
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let base = raiz().join("modelos").join("kitten-tts");

    // vocabulario: símbolo -> id
    let vocab: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(base.join("vocab.json"))?)?;

    // estilo de Sofia: (510, 256) float32 en crudo (little-endian)
    let crudo = std::fs::read(base.join("sofia-style.bin"))?;
    let estilo: Vec<f32> = crudo
        .chunks_exact(4)
        .map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]]))
        .collect();
    assert_eq!(estilo.len(), 510 * 256, "sofia-style.bin");

    // tokens de «hola»: mismos que tools/fonemas.py --solo → [0,156,57,54,43,10,0]
    let fonemas = "ˈola";
    let mut tok: Vec<i64> = vec![0];
    for c in fonemas.chars() {
        if let Some(id) = vocab.get(c.to_string()) {
            tok.push(id.as_i64().expect("id numérico"));
        }
    }
    tok.extend([10, 0]);
    println!("tokens de {fonemas:?}: {tok:?}");

    let fila = (tok.len() - 1).min(509);
    let style: Vec<f32> = estilo[fila * 256..(fila + 1) * 256].to_vec();

    let t0 = Instant::now();
    let entorno = ort::init().build()?;
    let mut sesion = Session::builder(&entorno)?
        .with_optimization_level(GraphOptimizationLevel::Level3)?
        .with_intra_threads(2)?
        .commit_from_file(base.join("kitten_tts_2_nano_es_int4.onnx"))?;
    println!("carga del modelo: {:?}", t0.elapsed());
    for o in sesion.outputs() {
        println!("  salida: {} ({:?})", o.name(), o.dtype());
    }

    let t1 = Instant::now();
    let salidas = sesion.run(inputs![
        "input_ids" => Tensor::from_array(([1usize, tok.len()], tok))?,
        "style"     => Tensor::from_array(([1usize, 256usize], style))?,
        "speed"     => Tensor::from_array(([1usize], vec![1.0f32]))?,
    ])?;
    let dt = t1.elapsed();
    println!("inferencia: {dt:?}");

    let (_forma, wav) = salidas["waveform"].try_extract_tensor::<f32>()?;
    let (_fdur, dur) = salidas["durations"].try_extract_tensor::<i64>()?;
    let muestras = wav.len();
    println!(
        "wav: {muestras} muestras = {:.2} s a 24 kHz · dur: {} frames · RTF {:.3}",
        muestras as f32 / 24000.0,
        dur.len(),
        dt.as_secs_f32() / (muestras as f32 / 24000.0)
    );

    // escribe la muestra para poder oírla
    let out = std::env::temp_dir().join("kitten_spike.wav");
    escribir_wav(&out, &wav)?;
    println!("muestra: {}", out.display());
    Ok(())
}

fn escribir_wav(ruta: &std::path::Path, muestras: &[f32]) -> std::io::Result<()> {
    use std::io::Write;
    let n = muestras.len() as u32;
    let datos = n * 2;
    let mut f = std::fs::File::create(ruta)?;
    f.write_all(b"RIFF")?;
    f.write_all(&(36 + datos).to_le_bytes())?;
    f.write_all(b"WAVEfmt ")?;
    f.write_all(&16u32.to_le_bytes())?;
    f.write_all(&1u16.to_le_bytes())?;      // PCM
    f.write_all(&1u16.to_le_bytes())?;      // mono
    f.write_all(&24000u32.to_le_bytes())?;  // Hz
    f.write_all(&48000u32.to_le_bytes())?;  // byte rate
    f.write_all(&2u16.to_le_bytes())?;      // block align
    f.write_all(&16u16.to_le_bytes())?;     // bits
    f.write_all(b"data")?;
    f.write_all(&datos.to_le_bytes())?;
    for s in muestras {
        let v = (s.clamp(-1.0, 1.0) * 32767.0) as i16;
        f.write_all(&v.to_le_bytes())?;
    }
    Ok(())
}

/* ============================================================================
   SECCIÓN: VOZ-LOCAL-WEB-WORKER (js/voz-worker.js) — E3-web
   ---------------------------------------------------------------------------
   Qué hace: KittenTTS 2 Nano **es int4** (el MISMO modelo que la app) sintetizando
   en WASM dentro del navegador. Existe para los navegadores **sin voz o con una
   muy robótica** (Firefox, Brave, Zen…): así la voz ya no depende del navegador
   y es la misma que en la app instalada.

   Por qué en un Worker: una síntesis tarda ~0,8 s (RTF ~0,8 en el spike); en el
   hilo principal la pantalla se congelaría a mitad de palabra.

   Ficheros que usa (todos del propio repo, sin CDN):
     · js/vendor/onnxruntime/ort.wasm.min.mjs + ort-wasm-simd-threaded.{mjs,wasm}
       — build **solo WASM** (14 MB; la variante `jsep` de `ort.min.js` pesa28 MB
       y es para WebGPU, que aquí no se usa). Se carga con `import()` dinámico.
     · modelos/kitten-tts/kitten_tts_2_nano_es_int4.onnx (8,4 MB) + sofia-style.bin
     · js/data/fonemas.js (0,9 MB) — tokens precalculados por tools/fonemas.py

   Contrato de inferencia (idéntico a src-tauri/src/voz.rs → `sintetizar`):
     input_ids int64 [1,L] · style float32 [1,256] (fila min(L-1,509) de
     sofia-style.bin) · speed float32 [1] → salidas `waveform` + `durations`
     → recorte por durations + fades5 ms → WAV mono16 bits a24 kHz.

   Mensajes (protocolo):
     → { tipo: "calentar" }                     pide cargar modelo y fonemas
     → { tipo: "sintetizar", id, chunks, vel }  chunks = [[ids], …] (FONEMAS[t])
     ← { tipo: "listo" }                        ya se puede sintetizar
     ← { tipo: "audio", id, wav }               ArrayBuffer WAV (transferido)
     ← { tipo: "error", id, mensaje }           quien llama reserva a la cadena
                                                de siempre (MP3 → voz del sistema)
   ============================================================================ */
"use strict";

/* `js/data/fonemas.js` es un script clásico que hace `window.FONEMAS = …` y en
   un worker NO existe `window`. Se crea aquí ANTES de los import(): los
   `import()` del cuerpo se evalúan en el momento (bien), mientras que un
   `import` estático se evaluaría antes que cualquier línea (mal). */
self.window = self;

const HZ = 24000;                 // frecuencia del modelo (config.json)
const GAP_MUESTRAS = 3600;        //0,15 s entre chunks (GAP_S en voz.rs)
const RUTA_MODELO = "../modelos/kitten-tts/";   // relativa a js/

let ort = null;
let sesion = null;
let estilo = null;
let cargando = null;

/** Carga runtime + modelo + fonemas una sola vez. */
function cargar() {
  if (sesion) return Promise.resolve(true);
  if (cargando) return cargando;
  cargando = (async () => {
    ort = await import("./vendor/onnxruntime/ort.wasm.min.mjs");
    // SharedArrayBuffer (hilos) solo existe con cross-origin isolation; sin él,
    // un solo hilo (más lento pero funciona, como en el spike).
    const aislado = typeof crossOriginIsolated === "boolean" && crossOriginIsolated;
    ort.env.wasm.numThreads = aislado ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    ort.env.wasm.wasmPaths = new URL("./vendor/onnxruntime/", import.meta.url).href;

    await import("./data/fonemas.js");          // window.FONEMAS
    if (!self.FONEMAS) throw new Error("sin fonemas (js/data/fonemas.js)");

    const [onnxBuf, estBuf] = await Promise.all([
      fetch(RUTA_MODELO + "kitten_tts_2_nano_es_int4.onnx").then(r => {
        if (!r.ok) throw new Error("ONNX HTTP " + r.status);
        return r.arrayBuffer();
      }),
      fetch(RUTA_MODELO + "sofia-style.bin").then(r => {
        if (!r.ok) throw new Error("estilo HTTP " + r.status);
        return r.arrayBuffer();
      })
    ]);
    sesion = await ort.InferenceSession.create(onnxBuf, { executionProviders: ["wasm"] });
    estilo = new Float32Array(estBuf);
    return true;
  })();
  return cargando.then(
    ok => ok,
    e => { cargando = null; throw e; }   // si falla, se puede reintentar
  );
}

/** Recorte por `durations` + fades de5 ms — réplica de voz.rs::postproceso. */
function postproceso(wavCrudo, durCrudo) {
  let w = Array.from(wavCrudo, x => Math.max(-1, Math.min(1, x)));
  const dur = Array.from(durCrudo, x => Number(x));
  if (dur.length) {
    const total = dur.reduce((a, b) => a + b, 0);
    const spf = Math.max(1, Math.round(w.length / Math.max(total, 1)));
    const lead = Math.max(0, (dur[0] - 1)) * spf;
    const trail = Math.max(0, (dur[dur.length - 1] - 1)) * spf;
    if (lead + trail + spf < w.length) w = w.slice(lead, w.length - trail);
  }
  const f = Math.min(120, Math.floor(w.length / 8));
  for (let i = 0; i < f; i++) {
    const g = i / f;
    w[i] *= g;
    w[w.length - 1 - i] *= g;
  }
  return Float32Array.from(w);
}

/** WAV mono16 bits a24 kHz — réplica exacta de voz.rs::wav16 (mismo formato
 *  que el comando de la app: reproduce el MISMO <audio> que los MP3). */
function wav16(m) {
  const datos = m.length * 2;
  const buf = new ArrayBuffer(44 + datos);
  const v = new DataView(buf);
  let o = 0;
  const texto = (t) => { for (let i = 0; i < t.length; i++) v.setUint8(o++, t.charCodeAt(i)); };
  texto("RIFF"); v.setUint32(o, 36 + datos, true); o += 4;
  texto("WAVEfmt "); v.setUint32(o, 16, true); o += 4;
  v.setUint16(o, 1, true); o += 2;              // PCM
  v.setUint16(o, 1, true); o += 2;              // mono
  v.setUint32(o, HZ, true); o += 4;
  v.setUint32(o, HZ * 2, true); o += 4;
  v.setUint16(o, 2, true); o += 2;
  v.setUint16(o, 16, true); o += 2;
  texto("data"); v.setUint32(o, datos, true); o += 4;
  for (let i = 0; i < m.length; i++) {
    const s = Math.max(-1, Math.min(1, m[i]));
    v.setInt16(o, Math.round(s * 32767), true); o += 2;
  }
  return new Uint8Array(buf);
}

/** Sintetiza todos los chunks y devuelve los bytes del WAV. */
async function sintetizar(chunks, velocidad) {
  await cargar();
  const n = Number(velocidad);
  const vel = (isFinite(n) && n >= 0.25 && n <= 4) ? n : 1;   // igual que voz.rs

  const partes = [];
  for (const tok of chunks || []) {
    if (!Array.isArray(tok) || tok.length < 4) continue;   // [0, x, 10, 0] mínimo
    const fila = Math.min(tok.length - 1, 509);
    const input = new ort.Tensor("int64", BigInt64Array.from(tok.map(x => BigInt(x))), [1, tok.length]);
    const st = new ort.Tensor("float32", estilo.subarray(fila * 256, fila * 256 + 256), [1, 256]);
    const sp = new ort.Tensor("float32", Float32Array.from([vel]), [1]);
    const res = await sesion.run({ input_ids: input, style: st, speed: sp });
    partes.push(postproceso(res.waveform.data, res.durations.data));
  }
  if (!partes.length) throw new Error("sin fonemas para sintetizar");

  const total = partes.reduce((n2, p) => n2 + p.length, 0) + GAP_MUESTRAS * (partes.length - 1);
  const salida = new Float32Array(total);
  let o = 0;
  for (let i = 0; i < partes.length; i++) {
    salida.set(partes[i], o);
    o += partes[i].length;
    if (i < partes.length - 1) o += GAP_MUESTRAS;   // pausa entre chunks
  }
  return wav16(salida);
}

self.onmessage = async (ev) => {
  const m = ev.data;
  if (!m || !m.tipo) return;
  try {
    if (m.tipo === "calentar") {
      await cargar();
      self.postMessage({ tipo: "listo" });
      return;
    }
    if (m.tipo === "sintetizar") {
      const wav = await sintetizar(m.chunks, m.velocidad);
      self.postMessage({ tipo: "audio", id: m.id, wav: wav.buffer }, [wav.buffer]);
      return;
    }
  } catch (e) {
    self.postMessage({ tipo: "error", id: m.id,
                       mensaje: String((e && e.message) || e) });
  }
};

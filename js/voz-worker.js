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
     → recorte del silencio por ENERGÍA (no por `durations`: se comía la
       primera letra, ver `postproceso`) + fades5 ms + normalización al
       nivel de Piper → WAV mono16 bits a24 kHz.

   Mensajes (protocolo):
     → { tipo: "calentar" }                     pide cargar modelo y fonemas
     → { tipo: "sintetizar", id, chunks, velocidad, recortar }
                                               chunks = [[ids], …] (FONEMAS[t]);
                                               recortar = 1 si t está en PORTADORES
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
/* Postproceso: constantes IDÉNTICAS a src-tauri/src/voz.rs (si cambia una,
   cambian las dos: el mismo audio en la app y en la web). */
const VENTANA = 60;               //2,5 ms de ventana de energía
const UMBRAL = 0.0001;            //0,01 % — ver comentario en src-tauri/src/voz.rs (v0.3.26: letras)
const MARGEN = 720;               //30 ms de respiro antes/después
/* Recorte de PORTADOR (v0.3.27) — mismas constantes que voz.rs (recorte_portador).
   Las letras/palabras de una sílaba se sintetizan dentro de «la letra, X» o
   «dime... X» y aquí se deja solo el último bloque de habla tras la pausa. */
const VENTANA_PORTADOR = 60;      //2,5 ms (HZ/400)
const UMBRAL_PORTADOR = 0.01;     //1 % del pico (conserva la fricativa /x/ de «ge»)
const HUECO_PORTADOR = 18;        //ventanas (45 ms) por debajo del umbral = la pausa
const MARGEN_PORTADOR = 720;      //30 ms de respiro
const FADE_PORTADOR = 96;         //4 ms
const NIVEL_DB = -15.5;           // media objetivo (Piper medido: −15,1 dB)
const RODILLA = 0.6;              // limitador suave: por debajo no se toca
const TECHO = 0.891;              // −1 dBFS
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

/** `[inicio, fin)` de donde HAY HABLA — réplica de voz.rs::limite_habla.
 *  Se mide la energía porque `durations` MIENTE en la pausa inicial: en «azul»
 *  dice475 ms de silencio y la «a» empieza a310 ms → el recorte viejo se
 *  comía310 ms de sonido («azul» sonaba «zul», «su» → «u»). */
function limiteHabla(w) {
  const n = Math.floor(w.length / VENTANA);
  if (n === 0) return [0, w.length];
  const rms = new Float64Array(n);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    const b = i * VENTANA;
    for (let j = 0; j < VENTANA; j++) { const x = w[b + j]; s += x * x; }
    rms[i] = Math.sqrt(s / VENTANA);
    if (rms[i] > pico) pico = rms[i];
  }
  if (!isFinite(pico) || pico <= 0) return [0, w.length];
  const umbral = pico * UMBRAL;
  let ini = -1;
  for (let i = 0; i < n; i++) {                    // DOS ventanas seguidas:
    if (rms[i] > umbral && (i + 1 === n || rms[i + 1] > umbral)) { ini = i; break; }
  }
  if (ini < 0) return [0, w.length];               // silencio puro: se queda
  let fin = ini;
  for (let i = ini; i < n; i++) if (rms[i] > umbral) fin = i + 1;
  return [ini * VENTANA, Math.min(fin * VENTANA, w.length)];
}

/** Clip + recorte del silencio + fades de5 ms — réplica de voz.rs::postproceso. */
function postproceso(wavCrudo) {
  let w = Float32Array.from(wavCrudo, x => Math.max(-1, Math.min(1, x)));
  const [i0, f0] = limiteHabla(w);
  const ini = Math.max(0, i0 - MARGEN);
  const fin = Math.min(w.length, f0 + MARGEN);
  if (ini < fin && fin - ini > VENTANA * 4) w = w.slice(ini, fin);
  const f = Math.min(120, Math.floor(w.length / 8));
  for (let i = 0; i < f; i++) {
    const g = i / f;
    w[i] *= g;
    w[w.length - 1 - i] *= g;
  }
  return w;
}

/** Recorte del PORTADOR — réplica de voz.rs::recorte_portador.
 *  Deja solo el ÚLTIMO bloque de habla tras la pausa (la letra/palabra).
 *  Si no hay pausa (no hay hueco > 45 ms por debajo del 1 %), devuelve todo. */
function recortePortador(wav) {
  const v = VENTANA_PORTADOR;
  const n = Math.floor(wav.length / v);
  if (n === 0) return wav;
  const rms = new Float64Array(n);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    const b = i * v;
    for (let j = 0; j < v; j++) { const x = wav[b + j]; s += x * x; }
    rms[i] = Math.sqrt(s / v);
    if (rms[i] > pico) pico = rms[i];
  }
  if (!isFinite(pico) || pico <= 0) return wav;
  const u = pico * UMBRAL_PORTADOR;
  let fin = -1;
  for (let i = n - 1; i >= 0; i--) if (rms[i] > u) { fin = i; break; }
  if (fin < 0) return wav;
  let ini = 0, corriendo = 0;
  for (let i = fin; i >= 0; i--) {
    if (rms[i] <= u) {
      corriendo++;
      if (corriendo > HUECO_PORTADOR) { ini = Math.min(fin, i + corriendo); break; }
    } else {
      corriendo = 0; ini = i;
    }
  }
  const a0 = Math.max(0, ini * v - MARGEN_PORTADOR);
  const b0 = Math.min(wav.length, (fin + 1) * v + MARGEN_PORTADOR);
  if (b0 <= a0) return wav;
  const y = wav.slice(a0, b0);
  const f = Math.min(FADE_PORTADOR, Math.floor(y.length / 8));
  for (let i = 0; i < f; i++) {
    const g = i / f;
    y[i] *= g;
    y[y.length - 1 - i] *= g;
  }
  return y;
}

/** Nivel de Piper con limitador suave — réplica de voz.rs::normalizar.
 *  Los MP3 viejos medían media −15,1 dB y el modelo salía a ≈ −22 dB. */
function normalizar(w) {
  if (w.length < VENTANA) return;
  let s2 = 0;
  for (let i = 0; i < w.length; i++) s2 += w[i] * w[i];
  const rms = Math.sqrt(s2 / w.length);
  if (!isFinite(rms) || rms <= 1e-6) return;       // silencio: no se toca
  const g = Math.min(40, Math.max(0.1, Math.pow(10, NIVEL_DB / 20) / rms));
  for (let i = 0; i < w.length; i++) {
    let a = Math.min(Math.abs(w[i]) * g, 1e6);
    a = a <= RODILLA ? a
                     : RODILLA + (TECHO - RODILLA) * Math.tanh((a - RODILLA) / (TECHO - RODILLA));
    w[i] = w[i] < 0 ? -a : a;
  }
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

/** Sintetiza todos los chunks y devuelve los bytes del WAV.
 *  Si `recortar` es true (texto en window.PORTADORES) deja solo la palabra. */
async function sintetizar(chunks, velocidad, recortar) {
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
    partes.push(postproceso(res.waveform.data));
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
  const w = recortar ? recortePortador(salida) : salida;
  normalizar(w);                             // nivel de Piper (ver NIVEL_DB)
  return wav16(w);
}

self.onmessage = async (ev) => {
  /* CodeQL js/missing-origin-check: se comprueba que el mensaje viene de
     NUESTRO origen (el worker es dedicado y solo lo crea js/audio.js, pero la
     comprobación es obligatoria). */
  if (ev.origin && ev.origin !== self.location.origin) return;
  const m = ev.data;
  if (!m || !m.tipo) return;
  try {
    if (m.tipo === "calentar") {
      await cargar();
      // se devuelve el id si lo trae: así quien calienta puede ESPERAR a que
      // el motor esté listo (SECCIÓN: PRECARGA-VOZ en js/audio.js).
      self.postMessage({ tipo: "listo", id: m.id });
      return;
    }
    if (m.tipo === "sintetizar") {
      const wav = await sintetizar(m.chunks, m.velocidad, !!m.recortar);
      self.postMessage({ tipo: "audio", id: m.id, wav: wav.buffer }, [wav.buffer]);
      return;
    }
  } catch (e) {
    self.postMessage({ tipo: "error", id: m.id,
                       mensaje: String((e && e.message) || e) });
  }
};

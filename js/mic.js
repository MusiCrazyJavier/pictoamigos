/* ============================================================================
   SECCIÓN: MICRÓFONO-PRACTICA  (js/mic.js)
   ---------------------------------------------------------------------------
   Qué controla: que el niño practique la PRONUNCIACIÓN con el micrófono y la
   app le diga si ha acertado (con felicitación) o le pida repetir.

   SUBSECCIONES:
     A) SECCIÓN: COMPARADOR-DE-VOZ   -> normaliza y compara lo dicho con la palabra
     B) SECCIÓN: MOTOR-NAVEGADOR     -> Web Speech API (0 MB, con modo sin conexión
                                        cuando el navegador lo permite)
     C) SECCIÓN: MOTOR-OFFLINE-VOSK  -> modelo Vosk local (34 MB, funciona sin internet)
     D) SECCIÓN: SELECCION-DE-MOTOR  -> qué motor usar y qué pasa si falla

   API pública:
     Mic.activo()                 -> bool (si el botón de micrófono está activo)
     Mic.umbral()                 -> 0.5 fácil | 0.7 normal | 0.85 estricto
     Mic.comprobar(palabra)       -> Promise<{ok, similitud, texto, motor}>
                                     rechaza con {codigo} cuando no se puede evaluar
     Mic.comparar(objetivo, [textos])  -> {ok, similitud, texto}   (para pruebas)
     Mic.estadoModelo()           -> "listo" | "descargando" | "disponible" | "no"
     Mic.descargarModelo(onPct)   -> Promise<void>  (prepara la voz sin conexión)
     Mic.mensajes[codigo]         -> texto amable para el niño
   Configuración (SECCIÓN: PANTALLA-AJUSTES):
     Mic.config = { activado, umbral, modo }
       umbral: "facil" | "normal" | "estricto"
       modo:   "auto" | "navegador" | "offline"
   Reglas (no romper):
     - Nunca castigar: si falla, se repite la palabra en voz alta y se anima a
       intentarlo otra vez. Sin signos rojos ni mensajes de error al niño.
     - Respeta prefers-reduced-motion (ver UI.felicitar).
   ========================================================================== */

window.Mic = (function () {

  const RUTA_BIBLIOTECA = "js/vendor/vosk.js";
  const RUTA_MODELO = "modelos/vosk-model-small-es-0.3.tar.gz";
  const CACHE_MODELO = "pictoamigos-modelo";
  const TIEMPO_ESPERA = 5200;                 // ms que se escucha antes de rendirse
  const UMBRALES = { facil: 0.5, normal: 0.6, estricto: 0.8 };

  /* App empaquetada (Tauri): aquí los trabajadores no pueden leer blob: y
     WebKitGTK no tiene reconocimiento -> se avisa en vez de quedarse colgado. */
  const EN_ESCRITORIO = !!(window.Voz && window.Voz.escritorio);

  /* Textos amables que ve el niño cuando algo falla */
  const mensajes = {
    desactivado:  "El micrófono está apagado en Ajustes",
    "sin-permiso":"Necesito el micrófono: permítelo en el navegador",
    "sin-voz":    "No te he oído… ¡inténtalo otra vez!",
    tiempo:       "Tardaste un poco… repite la palabra, tú puedes",
    "sin-motor":  "Este navegador no deja practicar la voz",
    "escritorio-sin-mic": "No pude iniciar la práctica de micrófono en la app de escritorio. Reinicia la app; si insiste, ábrela en el navegador (PWA).",
    "sin-modelo": "La voz sin conexión aún no está lista: ve a Ajustes y pulsa «Descargar voz sin conexión»",
    "modelo-no-encontrado": "No encuentro el fichero del modelo en la carpeta «modelos»: falta vosk-model-small-es-0.3.tar.gz",
    "modelo-fallo": "La voz sin conexión no ha arrancado: vuelve a descargarla en Ajustes",
    "sin-biblioteca": "Falta la biblioteca de voz (js/vendor/vosk.js): recarga la página",
    red:          "Sin conexión: la voz sin conexión se descarga la primera vez (Ajustes)",
    vacio:        "No he escuchado nada… ¡otra vez!",
    "no-iniciado":"No pude abrir el micrófono… inténtalo otra vez"
  };

  /* ============================ CONFIGURACIÓN ============================ */
  /* `bloquear`: mientras el micrófono escucha, los toques en los pictogramas
     no hacen nada (SECCIÓN: BLOQUEO-EN-PRÁCTICA en js/screens.js). Por
     defecto SÍ: sin eso el niño oye la palabra mientras espera la respuesta. */
  const cfg = { activado: true, umbral: "normal", modo: "auto", bloquear: true };
  try {
    const g = JSON.parse(localStorage.getItem("pictoamigos.mic") || "null");
    if (g) Object.assign(cfg, g);
  } catch (e) {}
  function guardar() {
    try { localStorage.setItem("pictoamigos.mic", JSON.stringify(cfg)); } catch (e) {}
  }
  function configurar(nuevo) { Object.assign(cfg, nuevo || {}); guardar(); }

  /* ======================================================================
     A) SECCIÓN: COMPARADOR-DE-VOZ
     ==================================================================== */
  /* ======================================================================
     A) SECCIÓN: COMPARADOR-DE-VOZ — ahora en RUST (logica/ → js/wasm/)
     ----------------------------------------------------------------------
     Normalizar, Levenshtein, similitud, muletillas, variantes y umbrales
     viven en `picto-logica` (con sus pruebas de paridad en
     logica/tests/paridad.rs). Aquí solo se delega en el módulo wasm que ya
     cargó js/contenido.js (window.Logica): UNA sola implementación para la
     app y para la web.
     ==================================================================== */

  /** El módulo wasm; null mientras no haya cargado (Contenido.iniciar()). */
  function logica() { return window.Logica || null; }

  function normalizar(t) {
    const L = logica();
    return L ? L.normalizar(String(t || "")) : String(t || "").toLowerCase();
  }

  function similitud(a, b) {
    const L = logica();
    if (!L) return a === b ? 1 : 0;
    return L.similitud(a, b);
  }

  function umbralActual() {
    const L = logica();
    // UMBRALES se queda aquí porque es lo que enseña Ajustes (get UMBRALES).
    const valor = L ? L.umbral_de(cfg.umbral) : UMBRALES[cfg.umbral];
    return valor != null ? valor : UMBRALES.normal;
  }

  /**
   * Compara la palabra objetivo con lo que el navegador/modelo entendió.
   * candidatos: array de textos (hipótesis) o un solo texto.
   * Devuelve { ok, similitud, texto } — el cálculo es de Rust.
   */
  function comparar(objetivo, candidatos, umbralNumero) {
    const L = logica();
    if (!L) return { ok: false, similitud: 0, texto: "" };
    const umbral = umbralNumero != null ? umbralNumero : umbralActual();
    const lista = (Array.isArray(candidatos) ? candidatos : [candidatos])
      .filter(x => typeof x === "string" && x);      // el JS ignoraba los falsy
    return JSON.parse(L.comparar_voz(String(objetivo || ""), JSON.stringify(lista), umbral));
  }

  /* ======================================================================
     B) SECCIÓN: MOTOR-NAVEGADOR  (Web Speech API)
     ==================================================================== */
  function claseReconocimiento() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }
  /* ¿Hay motor de reconocimiento del navegador USABLE?
     ⚠ Android WebView: la clase `webkitSpeechRecognition` EXISTE, pero el
     servicio de reconocimiento on-device no está disponible en el WebView
     (solo en Chrome). Chromium lo considera un mensaje IPC inválido y MATA EL
     PROCESO -> la app entera se cerraba al tocar el micrófono:
        "No binder found for interface media.mojom.OnDeviceSpeechRecognition"
        "Terminating renderer for bad IPC message"
     Por eso en Android se usa directamente el motor sin conexión (Vosk). */
  const ES_ANDROID = typeof navigator !== "undefined" &&
    /Android/i.test(navigator.userAgent || "");

  function hayNavegador() {
    if (ES_ANDROID) return false;      // WebView: no tocar SpeechRecognition
    return !!claseReconocimiento();
  }
  function hayMicrofono() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /** ¿Puede el navegador reconocer sin enviar audio a internet? (Chrome 135+) */
  let modoLocal = null;   // null = desconocido, true/false = conocido
  async function detectarModoLocal() {
    if (modoLocal !== null) return modoLocal;
    try {
      const R = window.SpeechRecognition;
      if (R && typeof R.available === "function") {
        const estado = await R.available({ langs: ["es-ES"], processLocally: true });
        modoLocal = (estado === "available");
      } else modoLocal = false;
    } catch (e) { modoLocal = false; }
    return modoLocal;
  }

  function comprobarNavegador(palabra) {
    const Clase = claseReconocimiento();
    if (!Clase) return Promise.reject({ codigo: "sin-motor" });

    return new Promise((resolve, reject) => {
      let r;
      try { r = new Clase(); } catch (e) { return reject({ codigo: "sin-motor" }); }

      r.lang = "es-ES";
      /* CORTE TEMPRANO: se escuchan también los parciales para poder cortar
         en cuanto se entienda la palabra (si no, el niño tenía que repetirla
         hasta agotar los5,2 s: medido, hasta3 veces). */
      r.interimResults = true;
      r.maxAlternatives = 5;
      r.continuous = false;
      if (modoLocal === true && "processLocally" in r) {
        try { r.processLocally = true; } catch (e) {}
      }

      let cerrado = false;
      const cerrar = (fn, valor) => {
        if (cerrado) return;
        cerrado = true;
        olvidarSesion();
        clearTimeout(temporizador);
        try { r.abort(); } catch (e) {}
        fn(valor);
      };
      const temporizador = setTimeout(() => cerrar(reject, { codigo: "tiempo" }), TIEMPO_ESPERA);
      // Segundo toque en el micrófono → cortar sin resultados (ver cancelar())
      registrarSesion(() => cerrar(resolve, { ok: false, texto: "", cancelado: true }));

      r.onresult = (ev) => {
        const textos = [];
        let hayFinal = false;
        for (const res of ev.results) {
          for (const alt of res) textos.push(alt.transcript);
          if (res.isFinal) hayFinal = true;
        }
        const cmp = comparar(palabra, textos);
        // En cuanto ALCANCE el umbral se para (aunque no haya terminado la
        // frase); si no llega, se sigue escuchando hasta el final o el tiempo.
        if (cmp.ok || hayFinal) cerrar(resolve, cmp);
      };
      r.onerror = (ev) => {
        const err = ev && ev.error;
        const mapa = {
          "not-allowed": "sin-permiso", "service-not-allowed": "sin-permiso",
          "audio-capture": "sin-permiso", "network": "red", "language-not-supported": "red",
          "no-speech": "sin-voz", "aborted": "sin-voz"
        };
        cerrar(reject, { codigo: mapa[err] || (err === "no-speech" ? "sin-voz" : "sin-voz") });
      };
      r.onend = () => { if (!cerrado) cerrar(reject, { codigo: "vacio" }); };

      try { r.start(); }
      catch (e) { cerrar(reject, { codigo: "no-iniciado" }); }
    });
  }

  /* ======================================================================
     C) SECCIÓN: MOTOR-OFFLINE-VOSK  (modelo local, sin internet)
     ==================================================================== */
  let bibliotecaCargando = null;
  let modeloVosk = null;
  let modeloCargando = null;
  let estadoDescarga = "no";     // "no" | "descargando" | "listo"

  function cargarBiblioteca() {
    if (window.Vosk) return Promise.resolve();
    if (bibliotecaCargando) return bibliotecaCargando;
    bibliotecaCargando = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = RUTA_BIBLIOTECA;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { bibliotecaCargando = null; reject({ codigo: "sin-biblioteca" }); };
      document.head.appendChild(s);
    });
    return bibliotecaCargando;
  }

  /** Devuelve la URL del modelo, usando la caché si ya se descargó. */
  async function obtenerModeloURL(onProgreso) {
    // APP ESCRITORIO (Tauri): se le pasa a Vosk la RUTA DIRECTA del modelo
    // dentro del paquete (modelos/...) en vez de un blob:, para que sea el
    // propio trabajador quien lo descargue desde tauri://. La web/PWA sigue
    // usando el blob de siempre (aquí no cambia nada).
    // (La causa real del fallo en escritorio era la CSP: sin 'unsafe-eval' el
    //  trabajador de Vosk no podía arrancar — ver src-tauri/tauri.conf.json.)
    if (EN_ESCRITORIO) {
      try {
        const r = await fetch(RUTA_MODELO, { method: "HEAD" });
        if (r.ok) {
          estadoDescarga = "listo";
          onProgreso && onProgreso(1);
          // URL ABSOLUTA: el trabajador resuelve las rutas relativas contra su
          // propia base (blob:), así que "modelos/..." no le llevaría a ningún sitio.
          return new URL(RUTA_MODELO, location.href).href;
        }
      } catch (e) { /* si falla, se avisa abajo con "modelo-no-encontrado" */ }
      throw { codigo: "modelo-no-encontrado" };
    }
    try {
      const cache = await caches.open(CACHE_MODELO);
      const guardado = await cache.match(RUTA_MODELO);
      if (guardado) {
        estadoDescarga = "listo";
        onProgreso && onProgreso(1);
        return URL.createObjectURL(await guardado.blob());
      }
    } catch (e) { /* sin caché disponible */ }

    let respuesta;
    try {
      respuesta = await fetch(RUTA_MODELO);
    } catch (e) {
      throw { codigo: "red" };                    // sin internet y no está en caché
    }
    if (!respuesta.ok) throw { codigo: "modelo-no-encontrado" };   // 404: falta el fichero

    const total = Number(respuesta.headers.get("content-length")) || 0;
    const partes = [];
    let recibido = 0;
    const lector = respuesta.body.getReader();
    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      partes.push(value);
      recibido += value.length;
      onProgreso && onProgreso(total ? Math.min(0.99, recibido / total) : 0);
    }
    const blob = new Blob(partes, { type: "application/gzip" });
    try {
      const cache = await caches.open(CACHE_MODELO);
      await cache.put(RUTA_MODELO, new Response(blob));
    } catch (e) { /* si no se puede guardar, se usa en esta sesión */ }
    estadoDescarga = "listo";
    onProgreso && onProgreso(1);
    return URL.createObjectURL(blob);
  }

  /** Descarga (o recupera) el modelo y lo deja listo para usar sin conexión.
   *  DEVUELVE SIEMPRE el modelo cargado (antes devolvía undefined si ya estaba
   *  en memoria y eso hacía fallar el reconocedor con "sin-modelo"). */
  function descargarModelo(onProgreso) {
    if (modeloVosk) return Promise.resolve(modeloVosk);
    if (modeloCargando) return modeloCargando;
    estadoDescarga = "descargando";
    modeloCargando = (async () => {
      await cargarBiblioteca();
      const url = await obtenerModeloURL(onProgreso);
      let modelo;
      try {
        modelo = await window.Vosk.createModel(url);
      } catch (e) {
        // Vosk rechaza sin motivo: se traduce a un código con mensaje claro
        throw { codigo: "modelo-fallo" };
      }
      if (!modelo) throw { codigo: "modelo-fallo" };
      modeloVosk = modelo;
      return modelo;
    })().catch((e) => {
      modeloCargando = null;
      estadoDescarga = "no";
      throw (e && e.codigo) ? e : { codigo: "modelo-fallo" };
    });
    return modeloCargando;
  }

  /** ¿Ya está el modelo descargado? (rápido, no lo carga) */
  async function modeloListo() {
    if (modeloVosk) return true;
    try {
      const cache = await caches.open(CACHE_MODELO);
      if (await cache.match(RUTA_MODELO)) return true;
    } catch (e) { /* seguimos */ }
    // El modelo viene integrado en el paquete (dist/modelos/)
    try {
      const r = await fetch(RUTA_MODELO, { method: "HEAD" });
      if (r.ok) return true;
    } catch (e) { /* seguimos */ }
    return false;
  }

  /* ======================================================================
     E) SECCIÓN: PRECARGA-MIC — el motor de calificación listo ANTES del
     primer uso (complementa la SECCIÓN: MOTOR-OFFLINE-VOSK).
     ---------------------------------------------------------------------
     El primer uso pagaba TODO junto: cargar `vosk.js`, crear el modelo
     (34 MB) y abrir el AudioContext → el niño esperaba con el botón en la
     mano. Aquí se prepara en segundo plano, SOLO si el modelo ya está
     disponible (si no, la descarga sigue ofreciéndose en Ajustes, como
     hasta ahora) y si hay RAM de sobra: el modelo ocupa ~40 MB vivos.
     ==================================================================== */
  let contextoVosk = null;

  /** UN solo AudioContext para todas las prácticas: crearlo en cada una
   *  añadía ~100-300 ms (y al «cambiar de plantilla» se notaba). */
  function audioVosk() {
    if (contextoVosk && contextoVosk.state !== "closed") return contextoVosk;
    const Clase = window.AudioContext || window.webkitAudioContext;
    try { contextoVosk = Clase ? new Clase() : null; } catch (e) { contextoVosk = null; }
    return contextoVosk;
  }

  /** Precarga librería + modelo + AudioContext. Devuelve true si al final
   *  el motor quedó listo (la app lo llama en segundo plano). */
  async function precargar() {
    if (!cfg.activado || !hayMicrofono()) return false;
    if (modeloVosk) return true;
    const ram = navigator.deviceMemory;          // Chrome/WebView lo traen
    if (typeof ram === "number" && ram < 4) {
      window.Diag && Diag("mic: sin precarga (RAM " + ram + " GB)");
      return false;                              // se carga al primer uso
    }
    try {
      if (!(await modeloListo())) return false;  // sin modelo: nada que hacer
      const t0 = Date.now();
      await descargarModelo(() => {});
      const c = audioVosk();
      if (c && c.state === "suspended") { try { await c.resume(); } catch (e) {} }
      window.Diag && Diag("mic: motor listo en " + (Date.now() - t0) + " ms");
      return true;
    } catch (e) { return false; }
  }

  /** Escucha con Vosk y devuelve la comparación con la palabra. */
  async function comprobarOffline(palabra, onProgreso) {
    if (!hayMicrofono()) throw { codigo: "sin-permiso" };
    const modelo = await descargarModelo(onProgreso);
    if (!modelo || typeof modelo.KaldiRecognizer !== "function") {
      throw { codigo: "modelo-fallo" };
    }

    let stream;
    try {
      stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 }
        }),
        //20 s: si no llega el permiso, se avisa en vez de quedarse escuchando
        new Promise((_, rechazar) =>
          setTimeout(() => rechazar({ codigo: "sin-permiso" }), 20000))
      ]);
    } catch (e) { throw { codigo: "sin-permiso" }; }

    // UN contexto para todas las prácticas (SECCIÓN: PRECARGA-MIC): crearlo
    // en cada una era parte de lo que tardaba «al cambiar de plantilla».
    const contexto = audioVosk();
    if (!contexto) throw { codigo: "modelo-fallo" };
    try { if (contexto.state === "suspended") await contexto.resume(); } catch (e) {}

    let reconocedor;
    try { reconocedor = new modelo.KaldiRecognizer(contexto.sampleRate); }
    catch (e) {
      stream.getTracks().forEach(t => t.stop());
      contexto.close();
      throw { codigo: "modelo-fallo" };
    }

    return new Promise((resolve, reject) => {
      let cerrado = false;
      let final = "", parcial = "";
      let temporizador = null;

      const limpiar = () => {
        clearTimeout(temporizador);
        try { reconocedor.remove(); } catch (e) {}
        // El AudioContext NO se cierra: es el mismo para todas las prácticas
        // (SECCIÓN: PRECARGA-MIC). Solo se suelta el MICRO.
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      };
      const cerrar = (fn, valor) => {
        if (cerrado) return;
        cerrado = true;
        olvidarSesion();
        limpiar();
        fn(valor);
      };
      // Segundo toque en el micrófono → cortar sin resultados (ver cancelar())
      registrarSesion(() => cerrar(resolve, { ok: false, texto: "", cancelado: true }));

      reconocedor.on("result", (msg) => {
        final = (msg && msg.result && msg.result.text) || "";
        if (final.trim()) cerrar(resolve, comparar(palabra, [final]));
      });
      // Al terminar la frase (onend del reconocedor) con texto parcial
      // disponible se compara YA, sin esperar al tiempo completo.
      reconocedor.on("end", () => {
        const texto = final || parcial;
        if (!cerrado && texto && texto.trim()) cerrar(resolve, comparar(palabra, [texto]));
      });
      reconocedor.on("partialresult", (msg) => {
        parcial = (msg && msg.result && msg.result.partial) || parcial;
        /* CORTE TEMPRANO: en cuanto un parcial alcance el umbral se para
           (mismo criterio que en el navegador). Si no llega, se sigue
           escuchando hasta el final de la frase o el tiempo. */
        if (!cerrado && parcial && parcial.trim()) {
          const cmp = comparar(palabra, [parcial]);
          if (cmp.ok) cerrar(resolve, cmp);
        }
      });

      temporizador = setTimeout(() => {
        try { reconocedor.retrieveFinalResult(); } catch (e) {}
        setTimeout(() => {
          const texto = final || parcial;
          if (texto && texto.trim()) cerrar(resolve, comparar(palabra, [texto]));
          else cerrar(reject, { codigo: "sin-voz" });
        }, 500);
      }, TIEMPO_ESPERA);

      try {
        const fuente = contexto.createMediaStreamSource(stream);
        const proceso = contexto.createScriptProcessor(4096, 1, 1);
        proceso.onaudioprocess = (ev) => {
          try { reconocedor.acceptWaveform(ev.inputBuffer); } catch (e) {}
        };
        fuente.connect(proceso);
        proceso.connect(contexto.destination);   // necesario para que dispare
      } catch (e) {
        cerrar(reject, { codigo: "sin-voz" });
      }
    });
  }

  /* ======================================================================
     D) SECCIÓN: SELECCION-DE-MOTOR
     ==================================================================== */
  function activo() { return !!cfg.activado && hayMicrofono(); }

  /* ======================================================================
     F) SECCIÓN: CANCELACION  (dentro de la práctica)
     ---------------------------------------------------------------------
     Si el niño pulsa el micrófono una SEGUNDA vez, se corta la escucha y
     todo sigue como si nada: sin «¡Muy bien!» ni «¡Otra vez!» (lo pidió el
     autor: si no, para salir había que pasar por uno de los dos).
     ==================================================================== */
  let sesionActiva = null;

  function registrarSesion(cancelar) { sesionActiva = { cancelar }; }
  function olvidarSesion() { sesionActiva = null; }

  /** Corta la escucha en curso. Devuelve true si había algo que cortar. */
  function cancelar() {
    const s = sesionActiva;
    sesionActiva = null;
    if (!s) return false;
    try { s.cancelar(); } catch (e) {}
    return true;
  }

  /** Reintenta UNA vez si el intento falla muy rápido (<2,5 s): eso casi
   *  siempre es el pipeline de GStreamer aún calentándose (primer uso del
   *  micrófono en la app empaquetada: "gst_caps_append" CRITICAL) y no un
   *  error del usuario. Si tarda más, era el niño hablando → no se repite. */
  async function reintentarRapido(intento) {
    const t0 = Date.now();
    try { return await intento(); }
    catch (e) {
      const rapido = Date.now() - t0 < 2500;
      const codigos = ["sin-voz", "sin-permiso", "modelo-fallo", "sin-biblioteca"];
      if (rapido && codigos.indexOf(e && e.codigo) >= 0) {
        await new Promise(r => setTimeout(r, 400));
        return intento();
      }
      throw e;
    }
  }

  async function comprobar(palabra, opciones) {
    const onProgreso = opciones && opciones.onProgreso;
    if (!cfg.activado) throw { codigo: "desactivado" };
    if (!hayMicrofono()) throw { codigo: "sin-permiso" };
    // (antes: si era escritorio se rendía sin intentar; ahora se intenta con la
    //  URL directa del modelo y si falla se informa el error real)

    if (cfg.modo === "offline") return reintentarRapido(() => comprobarOffline(palabra, onProgreso));

    if (hayNavegador()) {
      if (modoLocal === null) { try { await detectarModoLocal(); } catch (e) {} }
      try {
        try {
          return await comprobarNavegador(palabra);
        } catch (e1) {
          // Palabra suelta y corta ("ocho", "dos"): el reconocedor a veces no
          // devuelve nada la primera vez. Se reintenta UNA vez automáticamente.
          if (e1 && (e1.codigo === "sin-voz" || e1.codigo === "vacio" ||
                     e1.codigo === "tiempo")) {
            return await comprobarNavegador(palabra);
          }
          throw e1;
        }
      } catch (e) {
        // Solo si el MOTOR falló (sin red, sin soporte…) se usa el sin conexión.
        // Si simplemente no se oyó nada ("sin-voz") no se cambia de motor.
        const reintentables = ["red", "sin-motor", "no-iniciado"];
        if (cfg.modo === "auto" && reintentables.indexOf(e.codigo) >= 0) {
          try {
            return await comprobarOffline(palabra, onProgreso);
          } catch (e2) {
            // Si el modelo no está disponible se avisa con el error original
            if (e2 && e2.codigo && e2.codigo !== "sin-permiso") throw e2;
            throw e;
          }
        }
        throw e;
      }
    }
    // Sin reconocimiento de navegador (p. ej. Firefox): motor sin conexión.
    // Si el modelo no está descargado, se descarga ahora (34 MB, con progreso).
    try {
      return await comprobarOffline(palabra, onProgreso);
    } catch (e) {
      throw (e && e.codigo) ? e : { codigo: "sin-modelo" };
    }
  }

  async function estadoModelo() {
    if (estadoDescarga === "descargando") return "descargando";
    if (modeloVosk) return "listo";
    return (await modeloListo()) ? "disponible" : "no";
  }

  return {
    activo, comprobar, comparar, similitud, normalizar, umbralActual, precargar,
    cancelar,
    estadoModelo, descargarModelo, configurar, mensajes,
    hayNavegador, hayMicrofono,
    get config() { return Object.assign({}, cfg); },
    get UMBRALES() { return Object.assign({}, UMBRALES); }
  };
})();

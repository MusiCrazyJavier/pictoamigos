/* ============================================================================
   SECCIÓN: NIVEL-DE-CONTENIDO  (js/contenido.js)
   ---------------------------------------------------------------------------
   Adaptador DELGADO: la lógica vive en Rust (`logica/`) y llega aquí como
   WASM (`js/wasm/picto_logica.js`, compilado con tools/build-wasm.sh). Este
   fichero solo conserva lo que es del NAVEGADOR: la persistencia en
   localStorage (nivel, modo, densidad) y la carga del wasm.

   QUÉ NO CAMBIA (mismo comportamiento que siempre):
     · las tres preferencias se guardan en el dispositivo con las mismas
       claves (pictoamigos.contenido / .modo / .densidad);
     · un niño no puede bajar a Básico por accidente: solo desde Ajustes;
     · si el wasm no llega, nada se rompe: se devuelven valores vacíos y se
       anota en Diag (las pantallas ya lo tratan como opcional).

   CÓMO SE CARGA: `Contenido.iniciar()` devuelve una promesa; main.js la
   ESPERA antes del primer render (todas las pantallas llaman a idDe/buscar
   de forma síncrona). Si alguien la llama antes, se ve en Diag.

   API (idéntica a la de siempre, más `iniciar`/`listo`):
     Contenido.iniciar()          -> Promise<bool>   (carga el wasm)
     Contenido.listo()            -> bool
     Contenido.nivel()            -> "basico" | "medio" | "avanzado"
     Contenido.establecer(id)     -> cambia y guarda
     Contenido.opciones()         -> [{id, nombre, nota}]
     Contenido.nivelesExtra()     -> niveles que se añaden al HOME
     Contenido.conBuscador()      -> true si el buscador está disponible
     Contenido.idDe(palabra)      -> ID o null
     Contenido.buscar(texto, máx) -> [{palabra, id}]
     Contenido.resumen()          -> texto para enseñar en Ajustes
     Contenido.hayMedio/hayCatalogo/vocabulario()
     Contenido.modo() / establecerModo(id)
     Contenido.densidad() / establecerDensidad(id)
   ============================================================================ */
window.Contenido = (function () {

  const CLAVE = "pictoamigos.contenido";

  /* ---------- 1) Estado persistido (ESTO SE QUEDA EN JS: es localStorage) ---------- */
  const NIVELES = ["basico", "medio", "avanzado"];
  let actual = "basico";
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && NIVELES.indexOf(guardado) >= 0) actual = guardado;
  } catch (e) { /* sin almacenamiento: se queda en Básico */ }

  function guardar() {
    try { localStorage.setItem(CLAVE, actual); } catch (e) {}
  }

  function nivel() { return actual; }

  function establecer(id) {
    if (NIVELES.indexOf(id) < 0) return false;
    actual = id;
    guardar();
    return true;
  }

  /* ---------- 2) El WASM (la lógica de verdad) ---------- */
  let W = null;            // módulo ya inicializado
  let promesaWasm = null;  // para que iniciar() sea idempotente

  function aviso(funcion) {
    // Diag puede no existir todavía si alguien la llama muy pronto.
    if (window.Diag) window.Diag("Contenido." + funcion + " sin wasm (¿no se esperó iniciar()?)");
  }

  function iniciar() {
    if (promesaWasm) return promesaWasm;
    /* SECCIÓN: WASM-CACHE — la URL lleva la VERSIÓN para que ni el navegador
       ni el WebView de la app sirvan un `.wasm` GUARDADO de una versión
       anterior. Medido (21/12/2026): tras regenerar el binario, el navegador
       lo seguía sacando de la caché (transferSize 0) y los cambios nuevos no
       se veían — en la app actualizada sería el mismo susto. */
    const ver = encodeURIComponent(window.__VERSION__ || "0");
    promesaWasm = import("./wasm/picto_logica.js?v=" + ver)
      .then(async (mod) => {
        // descarga y complica picto_logica_bg.wasm (también con la versión)
        await mod.default("js/wasm/picto_logica_bg.wasm?v=" + ver);
        W = mod;
        // El MISMO módulo lo usa el comparador de voz (js/mic.js): así no hay
        // que cargarlo dos veces ni duplicar la lógica. Ver SECCIÓN: MIC.
        window.Logica = W;
        if (window.Diag) window.Diag("lógica en Rust (wasm) lista");
        return true;
      })
      .catch((e) => {
        if (window.Diag) window.Diag("wasm de Contenido: " + (e && e.message));
        W = null;
        promesaWasm = null;           // se puede reintentar
        return false;
      });
    return promesaWasm;
  }

  function listo() { return !!W; }

  /* ---------- 3) API: delega en el wasm ---------- */
  function idDe(palabra) {
    if (!W) { aviso("idDe"); return null; }
    const id = W.id_de(palabra);
    return id === undefined ? null : id;      // el JS devolvía null
  }

  function nivelesExtra() {
    if (!W) { aviso("nivelesExtra"); return []; }
    return JSON.parse(W.niveles_extra(actual));
  }

  function conBuscador() {
    if (!W) { aviso("conBuscador"); return false; }
    return W.con_buscador(actual);
  }

  function buscar(texto, max) {
    if (!W) { aviso("buscar"); return []; }
    return JSON.parse(W.buscar(actual, texto || "", max || 60));
  }

  function resumen() {
    if (!W) { aviso("resumen"); return ""; }
    return W.resumen(actual);
  }

  function hayMedio() { return W ? W.hay_medio() : false; }
  function hayCatalogo() { return W ? W.hay_catalogo() : false; }

  function vocabulario() {
    if (!W) { aviso("vocabulario"); return []; }
    return JSON.parse(W.vocabulario(actual));
  }

  function opciones() {
    if (!W) { aviso("opciones"); return []; }
    return JSON.parse(W.opciones());
  }

  /* ---------- 4) Modo de uso (Alumno · Docente): localStorage ---------- */
  const CLAVE_MODO = "pictoamigos.modo";
  const MODOS = ["alumno", "docente"];
  let modo = "alumno";
  try {
    const g = localStorage.getItem(CLAVE_MODO);
    if (g && MODOS.indexOf(g) >= 0) modo = g;
  } catch (e) { /* sin almacenamiento: Alumno */ }

  function modoActual() { return modo; }
  function establecerModo(m) {
    if (MODOS.indexOf(m) < 0) return false;
    modo = m;
    try { localStorage.setItem(CLAVE_MODO, m); } catch (e) {}
    return true;
  }

  /* ---------- 5) Densidad de tarjetas: localStorage ---------- */
  const CLAVE_DENSIDAD = "pictoamigos.densidad";
  const DENSIDADES = ["auto", "1", "2", "3"];
  let densidad = "auto";
  try {
    const g = localStorage.getItem(CLAVE_DENSIDAD);
    if (g && DENSIDADES.indexOf(g) >= 0) densidad = g;
  } catch (e) { /* sin almacenamiento: automática */ }

  function densidadActual() { return densidad; }
  function establecerDensidad(d) {
    if (DENSIDADES.indexOf(d) < 0) return false;
    densidad = d;
    try { localStorage.setItem(CLAVE_DENSIDAD, d); } catch (e) {}
    return true;
  }

  return { iniciar, listo, nivel, establecer, opciones, nivelesExtra, conBuscador,
           idDe, buscar, resumen, hayMedio, hayCatalogo, vocabulario,
           modo: modoActual, establecerModo,
           densidad: densidadActual, establecerDensidad,
           /* útil para pruebas y para el service worker */ CLAVE };
})();

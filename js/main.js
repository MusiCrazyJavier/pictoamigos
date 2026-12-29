/* ============================================================================
   SECCIÓN: CONTROLADOR-PRINCIPAL  (js/main.js)
   ---------------------------------------------------------------------------
   Qué controla: en qué pantalla estamos, cómo se navega y el arranque de la app.
   - Estado: { pantalla, nivelId, fraseIdx, retorno }
   - Pantallas disponibles: "home" | "nivel" | "frases" | "catalogo" |
     "pizarra" | "imprimir" | "agendas" | "emociones" | "ajustes" | "creditos"
   - Cambia el título de la cabecera y muestra/oculta el botón de atrás.
   - Arranca el service worker (SECCIÓN: PWA-OFFLINE).
   Cómo modificar:
     - Pantalla inicial: buscar PANTALLA_INICIAL.
     - Añadir una pantalla nueva:
         1. Crea la función en SECCIÓN: PANTALLAS (js/screens.js).
         2. Añádela al mapa PANTALLAS_DE_ABAJO.
         3. Llámala desde donde quieras: ctx.irA("miPantalla", { datos }).
     - Título de cada pantalla: mapa TITULOS.
   ========================================================================== */

(function () {

  const PANTALLA_INICIAL = "home";

  const estado = {
    pantalla: PANTALLA_INICIAL,
    nivelId: null,
    fraseIdx: 0
  };

  const TITULOS = {
    home: "PictoAmigos",
    nivel: () => {
      const todos = (window.NIVELES || [])
        .concat(window.NIVELES_MEDIO || [])
        .concat(window.CUERPO_NIVELES || []);
      const n = todos.find(x => x.id === estado.nivelId);
      return n ? n.nombre : "Nivel";
    },
    frases: "Formar Frases",
    catalogo: "Buscar palabras",
    pizarra: "Pizarra",
    imprimir: "Imprimir Pictos",
    agendas: () => (estado.editorAgendas ? "Crear agendas" : "Primero – Después"),
    emociones: "¿Cómo me siento?",
    memorama: "Memorama",
    puzzle: "Puzzle",
    letras: "Busca la letra",
    atencion: "Atención",
    abecedario: "Abecedario",
    herramientas: "Herramientas",
    ajustes: "Ajustes",
    creditos: "Créditos"
  };

  const PANTALLAS_DE_ABAJO = {
    home: () => Pantallas.home(ctx),
    nivel: () => Pantallas.nivel(ctx),
    frases: () => Pantallas.frases(ctx),
    catalogo: () => Pantallas.catalogo(ctx),
    pizarra: () => Pantallas.pizarra(ctx),
    imprimir: () => Pantallas.imprimir(ctx),
    agendas: () => Pantallas.agendas(ctx),
    emociones: () => Pantallas.emociones(ctx),
    memorama: () => Pantallas.memorama(ctx),
    puzzle: () => Pantallas.puzzle(ctx),
    letras: () => Pantallas.letras(ctx),
    atencion: () => Pantallas.atencion(ctx),
    abecedario: () => Pantallas.abecedario(ctx),
    herramientas: () => Pantallas.herramientas(ctx),
    ajustes: () => Pantallas.ajustes(ctx),
    creditos: () => Pantallas.creditos(ctx)
  };

  /* ---------- NAVEGACIÓN ----------
     De un solo botón: la CASITA de la cabecera vuelve al menú principal.
     Ya no hay gestos de deslizar (SECCIÓN: GESTOS-NAVEGACION eliminada) ni
     pila de "volver a la pantalla anterior": menos formas de salir sin querer. */
  /* ======================================================================
     SECCIÓN: ATRAS-ANDROID — el gesto/botón de atrás del teléfono regresa a
     la pantalla anterior y SOLO sale de la app cuando ya se está en el inicio
     (petición del autor).
       · `historial` guarda una foto de `estado` por cada cambio de PANTALLA
         (dentro de la misma pantalla —p. ej. siguiente frase— no se apila).
       · En Android, Tauri v2 emite el evento «back-button» del plugin app
         solo si hay un oyente; si no lo hay, el sistema hace su gesto normal
         (salir). Por eso el oyente se registra SOLO fuera de home y se quita
         al llegar a home.
     ====================================================================== */
  const historial = [];
  let oyenteAtras = null;          // { id } del canal registrado

  function irA(pantalla, datos) {
    if (!PANTALLAS_DE_ABAJO[pantalla]) return;
    if (pantalla === PANTALLA_INICIAL) {
      historial.length = 0;        // el inicio es la raíz: se vacía
    } else if (estado.pantalla && estado.pantalla !== pantalla) {
      historial.push(Object.assign({}, estado));
    }
    estado.pantalla = pantalla;
    Object.assign(estado, datos || {});
    render();
  }

  function volverAtras() {
    const previa = historial.pop();
    if (!previa) return false;
    Object.keys(estado).forEach(k => { delete estado[k]; });
    Object.assign(estado, previa);
    render();
    return true;
  }

  function registrarOyenteAtras() {
    const TI = window.__TAURI_INTERNALS__;
    if (!TI || !TI.transformCallback || oyenteAtras) return;
    try {
      let id = 0;
      id = TI.transformCallback((ev) => {
        if (ev && "end" in ev) return;           // fin del canal
        volverAtras();
      });
      const peticion = { event: "back-button", handler: "__CHANNEL__:" + id };
      const ok = () => { oyenteAtras = { id }; };
      TI.invoke("plugin:app|register_listener", peticion)
        .then(ok)
        .catch(() => TI.invoke("plugin:app|registerListener", peticion).then(ok).catch(() => {}));
    } catch (e) {}
  }

  function quitarOyenteAtras() {
    const TI = window.__TAURI_INTERNALS__;
    if (!TI || !oyenteAtras) return;
    const id = oyenteAtras.id;
    oyenteAtras = null;
    try { if (TI.unregisterCallback) TI.unregisterCallback(id); } catch (e) {}
    try {
      TI.invoke("plugin:app|remove_listener", { event: "back-button", channelId: id })
        .catch(() => {});
    } catch (e) {}
  }

  function actualizarOyenteAtras() {
    if (!window.__TAURI_INTERNALS__) return;     // web/escritorio: no aplica
    if (estado.pantalla === PANTALLA_INICIAL) quitarOyenteAtras();
    else registrarOyenteAtras();
  }

  const ctx = { irA, estado };

  /* ---------- PINTAR PANTALLA ---------- */
  function render() {
    const vista = document.getElementById("vista");
    const titulo = document.getElementById("titulo-cabecera");
    const botonVolver = document.getElementById("boton-volver");

    Voz.detener();                       // nada de voces encadenadas al cambiar
    vista.innerHTML = "";

    const construir = PANTALLAS_DE_ABAJO[estado.pantalla] || PANTALLAS_DE_ABAJO.home;
    vista.appendChild(construir());

    const t = TITULOS[estado.pantalla];
    titulo.textContent = typeof t === "function" ? t() : t;
    /* SECCIÓN: TITULO-CABECERA-AJUSTE — si el título no cabe en una línea se
       BAJA la fuente (22 → 13 px) en vez de cortarlo con «…» (medido con
       scrollWidth/clientWidth; "Primero – Después" salía como "Primero …"). */
    titulo.style.fontSize = "";
    let fuente = 22;
    while (fuente > 13 && titulo.scrollWidth > titulo.clientWidth + 1) {
      fuente -= 1;
      titulo.style.fontSize = fuente + "px";
    }
    botonVolver.hidden = estado.pantalla === PANTALLA_INICIAL;
    document.title = (typeof t === "function" ? t() : t) + " — PictoAmigos";

    vista.scrollTop = 0;
    UI.anunciar(titulo.textContent);
    actualizarOyenteAtras();
  }

  /* SECCIÓN: PRECARGA-VOZ — promesa del motor de voz, que se dispara en
     `iniciar()`. La pantalla de carga no se esconde hasta que el motor esté
     listo (o pasen3 s): así el PRIMER toque del niño no espera. */
  let motorVozListo = Promise.resolve(true);

  /* ---------- PANTALLA DE CARGA ----------
     Mientras llegan los pictogramas (y GStreamer termina de prepararse en la
     app de escritorio) se muestra una pantalla amable. Se oculta cuando las
     imágenes de la PRIMERA pantalla están cargadas, o a los 6 s como máximo
     (así, sin internet, no se queda bloqueada nunca). */
  /* ======================================================================
     SECCIÓN: VUELO-DEL-LOGO — el picto que "baila" en la pantalla de carga
     vuela hasta su sitio DEFINITIVO: el icono de la cabecera
     (.icono-cabecera, SECCIÓN: ICONO-CABECERA en css/styles.css).
     Se CLONA (el original se queda en la pantalla, que se oculta sola) y se
     anima solo con `transform` (GPU, sin reflows). Se respeta
     prefers-reduced-motion.
     ==================================================================== */
  function volarLogo(pantalla) {
    try {
      const destino = document.querySelector(".icono-cabecera");
      /* TODOS los caminos terminan mostrando el de la cabecera: si el vuelo no
         puede hacerse, al menos que el icono no se quede invisible. */
      const aterrizar = () => { if (destino) destino.classList.remove("oculta"); };

      const logo = pantalla && pantalla.querySelector(".carga-logo");
      if (!logo || !destino) {
        window.Diag && Diag("vuelo: sin " + (logo ? "destino" : "logo"));
        aterrizar();
        return false;
      }
      if (window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        window.Diag && Diag("vuelo: movimiento reducido, se omite");
        aterrizar();
        return false;
      }

      const a = logo.getBoundingClientRect();
      const b = destino.getBoundingClientRect();
      if (!a.width || !b.width) {
        window.Diag && Diag("vuelo: rect vacío (" + a.width + "/" + b.width + ")");
        aterrizar();
        return false;
      }
      window.Diag && Diag("vuelo: " + Math.round(a.width) + "→" +
                          Math.round(b.width) + " px");
      destino.classList.add("oculta");   // sigue oculto mientras vuela

      /* ENVOLTORIO: el que viaja es un <div>, no el <img>. Si se animara el
         propio picto, la animación CSS `carga-giro` (keyframes) PISARÍA el
         transform en línea — las animaciones tienen más prioridad que el
         estilo en línea— y el picto se quedaría bailando en el sitio (medido:
         no se movió en60 ms). Así el envoltura traslada y el picto de DENTRO
         sigue con su baile. */
      const volador = document.createElement("div");
      volador.className = "icono-volador";
      Object.assign(volador.style, {
        position: "fixed",
        left: a.left + "px",
        top: a.top + "px",
        width: a.width + "px",
        height: a.height + "px",
        zIndex: "9999",
        transformOrigin: "top left",
        transition: "transform .55s cubic-bezier(.4, 0, .2, 1)",
        pointerEvents: "none"
      });
      const interno = logo.cloneNode(true);   // conserva .carga-logo (su baile)
      Object.assign(interno.style, {
        width: "100%", height: "100%", margin: "0"
      });
      volador.appendChild(interno);
      document.body.appendChild(volador);
      /* FLIP: hay que FORZAR el cálculo del estilo INICIAL del envoltura antes
         de ponerle el transform. Si no, el navegador lo resuelve ya con el
         transform final, no hay transición que animar y el picto se queda
         quieto en el destino (medido:28 muestras sin moverse). */
      volador.getBoundingClientRect();
      logo.style.visibility = "hidden";      // el original no debe verse dos veces

      const dx = b.left - a.left;
      const dy = b.top - a.top;
      const k = b.width / a.width;
      volador.style.transform =
        "translate(" + dx + "px, " + dy + "px) scale(" + k + ")";
      /* PERMUTA: al terminar el vuelo (550 ms) el viajero desaparece Y el de
         la cabecera aparece en el MISMO instante — así nunca se ven dos. */
      setTimeout(() => {
        try { volador.remove(); } catch (e) {}
        aterrizar();
      }, 560);
      return true;
    } catch (e) {
      try { document.querySelector(".icono-cabecera").classList.remove("oculta"); }
      catch (e2) {}
      return false;
    }
  }

  function iniciarCarga() {
    const pantalla = document.getElementById("pantalla-carga");
    if (!pantalla) return;
    const t0 = Date.now();
    let ocultada = false;

    const esconder = () => {
      if (ocultada) return;
      ocultada = true;
      // Mínimo1,5 s visible: si no, la ventana de escritorio termina de
      // aparecer cuando la pantalla ya se fue y el usuario ni la ve.
      const espera = Math.max(0, 1500 - (Date.now() - t0));
      setTimeout(() => {
        volarLogo(pantalla);   // el picto bailarín vuela a la cabecera
        pantalla.classList.add("oculta");
        // SECCIÓN: BIENVENIDA — una frase al azar al terminar de cargar
        // (en la app suena sin tocar nada: wry lleva el autoplay activado).
        if (window.Voz && Voz.bienvenida) { try { Voz.bienvenida(); } catch (e) {} }
        // se retira del DOM al terminar la transición (no estorba al foco)
        setTimeout(() => { try { pantalla.remove(); } catch (e) {} }, 500);
      }, espera);
    };

      let imagenesOk = false;
      let motorOk = false;
      const mirar = () => { if (imagenesOk && motorOk) esconder(); };

      // 1) esperar a que carguen las <img> ya pintadas en la primera pantalla
      const imagenes = Array.from(document.querySelectorAll("#vista img"));
      if (imagenes.length) {
        let pendientes = imagenes.length;
        const unaMenos = () => { if (--pendientes <= 0) { imagenesOk = true; mirar(); } };
        imagenes.forEach(img => {
          if (img.complete) { unaMenos(); return; }
          img.addEventListener("load", unaMenos, { once: true });
          img.addEventListener("error", unaMenos, { once: true });
        });
      } else {
        imagenesOk = true;
        mirar();
      }

      // 2) el motor de voz (SECCIÓN: PRECARGA-VOZ): como máximo3 s
      Promise.race([motorVozListo, new Promise(r => setTimeout(r, 3000))])
        .then(() => { motorOk = true; mirar(); });

    // 2) red de seguridad: nunca más de 6 s (por si una imagen no responde)
    setTimeout(esconder, 6000);   // tope máximo
  }

  /* ======================================================================
     SECCIÓN: INSTALAR-WEBAPP  (ventana emergente en la versión web)
     --------------------------------------------------------------------------
     Qué controla: ofrecer instalar la PWA como aplicación, con casilla
     «no volver a mostrar».

     Reglas:
       - Solo se muestra si el navegador emite `beforeinstallprompt` (si no lo
         soporta, el evento nunca llega y no se muestra NADA).
       - Nunca en la app de escritorio ni en el APK: ahí ya está instalada.
       - Si el usuario marca «no volver a mostrar» (o ya la instaló), no se
         vuelve a preguntar: se guarda en localStorage.
       - Espera a que desaparezca la pantalla de carga para no competir con ella.
     ==================================================================== */
  const CLAVE_NO_INSTALAR = "pictoamigos.no-instalar";
  let eventoInstalacion = null;
  let capaInstalar = null;

  function ventanaInstalacionDisponible() {
    try { return localStorage.getItem(CLAVE_NO_INSTALAR) !== "1"; }
    catch (e) { return true; }
  }

  function guardarNoMostrar() {
    try { localStorage.setItem(CLAVE_NO_INSTALAR, "1"); } catch (e) {}
  }

  function ocultarInstalacion() {
    if (capaInstalar) { capaInstalar.hidden = true; }
  }

  function mostrarInstalacion() {
    if (capaInstalar || !eventoInstalacion || !ventanaInstalacionDisponible()) return;
    // no pisar la pantalla de carga mientras exista
    if (document.getElementById("pantalla-carga")) {
      setTimeout(mostrarInstalacion, 800);
      return;
    }

    const capa = document.createElement("div");
    capa.className = "capa-instalar";
    capa.id = "capa-instalar";
    capa.setAttribute("role", "dialog");
    capa.setAttribute("aria-modal", "true");
    capa.setAttribute("aria-labelledby", "instalar-titulo");

    const ficha = document.createElement("div");
    ficha.className = "ficha-instalar";

    const titulo = document.createElement("h2");
    titulo.id = "instalar-titulo";
    titulo.textContent = "Instalar PictoAmigos";

    const texto = document.createElement("p");
    texto.className = "nota-ajustes";
    // Sin prometer «funciona igual sin internet»: eso no se puede sostener en
    // la versión web. El caché del navegador solo guarda lo que ya se ha usado
    // (el contenido completo son ~263 MB:137 MB de pictogramas +126 MB de
    // audio, imposible de precachear de forma fiable). Las promesas de
    // «todo dentro» son de los instaladores (escritorio/Android), no de la PWA.
    texto.textContent = "Añádelo a la pantalla de inicio y ábrelo como una " +
      "aplicación, con su propio icono y sin barra de navegador.";

    const acciones = document.createElement("div");
    acciones.className = "acciones";
    const botonInstalar = UI.boton("Instalar como aplicación (WebApp)",
      "boton-primario", async () => {
        const ev = eventoInstalacion;
        eventoInstalacion = null;
        ocultarInstalacion();
        try { await ev.prompt(); } catch (e) {}
        try {
          const r = await ev.userChoice;
          if (r && r.outcome === "accepted") guardarNoMostrar();
        } catch (e) {}
      });
    const botonAhoraNo = UI.boton("Ahora no", "boton-secundario", () => {
      const marcado = !!capa.querySelector("#instalar-no-mostrar").checked;
      ocultarInstalacion();
      if (marcado) guardarNoMostrar();
    });
    acciones.append(botonInstalar, botonAhoraNo);

    const fila = document.createElement("label");
    fila.className = "fila-no-mostrar";
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.id = "instalar-no-mostrar";
    const textoCasilla = document.createElement("span");
    textoCasilla.textContent = "No volver a mostrar este aviso";
    fila.append(casilla, textoCasilla);

    ficha.append(titulo, texto, acciones, fila);
    capa.appendChild(ficha);
    document.body.appendChild(capa);
    capaInstalar = capa;

    // Esc cierra; el foco empieza en el botón principal
    capa.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const marcado = !!capa.querySelector("#instalar-no-mostrar").checked;
        ocultarInstalacion();
        if (marcado) guardarNoMostrar();
      }
    });
    try { botonInstalar.focus(); } catch (e) {}
  }

  function prepararInstalacionWeb() {
    // Solo navegador: en Tauri (escritorio/APK) este evento no llega nunca.
    if (window.__TAURI_INTERNALS__ || window.__TAURI__) return;
    if (!ventanaInstalacionDisponible()) return;

    window.addEventListener("beforeinstallprompt", (e) => {
      // Se guarda la invitación y NO se muestra el diálogo nativo del navegador:
      // usamos el nuestro, con el mismo estilo visual que la app.
      e.preventDefault();
      eventoInstalacion = e;
      setTimeout(mostrarInstalacion, 2600);   // tras la pantalla de carga
    });

    window.addEventListener("appinstalled", () => {
      guardarNoMostrar();
      ocultarInstalacion();
    });
  }

  /* ---------- ARRANQUE ---------- */
  async function iniciar() {
    const vista = document.getElementById("vista");

    /* ======================================================================
       SECCIÓN: DIAGNÓSTICO — línea de estado abajo a la izquierda, solo en
       la app empaquetada. Si la ventana se bloquea, esa línea indica en qué
       paso se quedó (README: «bloqueos en la app de escritorio»).
       ==================================================================== */
    const cajaDiag = document.createElement("div");
    cajaDiag.id = "diagnostico";
    cajaDiag.hidden = true;   // se muestra solo si hay un error
    document.body.appendChild(cajaDiag);
    window._diagLineas = [];
    window.Diag = function (txt) {
      try {
        window._diagLineas.push(txt);
        if (window._diagLineas.length > 14) window._diagLineas.shift();
        cajaDiag.textContent = window._diagLineas.join("  ·  ");
        console.log("[PictoAmigos]", txt);
      } catch (e) {}
    };
    cajaDiag.hidden = true;   // se muestra SOLO si hay un error
    // SECCIÓN: VERSIÓN — número visible en la pantalla de carga
    // (el de Ajustes lo pinta js/screens.js; la fuente es js/data/version.js)
    const cajaVersion = document.getElementById("carga-version");
    if (cajaVersion) {
      cajaVersion.textContent = window.__VERSION__
        ? "Versión " + window.__VERSION__ : "";
    }
    // SECCIÓN: VERSION-CABECERA — el mismo número junto al título, siempre
    // visible: sirve para comprobar de un vistazo qué versión está cargada.
    const badgeVersion = document.getElementById("version-cabecera");
    if (badgeVersion) {
      if (window.__VERSION__) {
        badgeVersion.textContent = window.__VERSION__;
        badgeVersion.title = "PictoAmigos versión " + window.__VERSION__;
        badgeVersion.hidden = false;
      } else {
        badgeVersion.hidden = true;
      }
    }

    /* SECCIÓN: ICONO-CABECERA (permuta) — se oculta EN CUANTO arranca para
       que el de la pantalla de carga pueda volar hasta su sitio y permutarse
       con él al aterrizar. Si el vuelo no llega a hacerse, volarLogo() lo
       vuelve a mostrar (todos los caminos lo muestran). */
    const iconoCabecera = document.querySelector(".icono-cabecera");
    if (iconoCabecera) iconoCabecera.classList.add("oculta");

    /* SECCIÓN: WASM — se espera ANTES de programar nada que hable o pinte
       (el calentamiento de audio va con setTimeout y podría llegar antes). */
    await Contenido.iniciar();

    /* ======================================================================
       SECCIÓN: PANTALLA-ANDROID — que la app pueda dibujar BAJO el recorte
       (notch/cámara) en las dos orientaciones. Solo en Android: en escritorio
       el plugin no existe y la llamada rechazaría. Ver PantallaPlugin.kt.
       ==================================================================== */
    if (window.__TAURI_INTERNALS__ && window.Voz && Voz.movil) {
      window.__TAURI_INTERNALS__.invoke("plugin:pantalla|completa")
        .then(() => window.Diag && Diag("pantalla: recorte permitido"))
        .catch((e) => window.Diag && Diag("pantalla: " + (e && e.message)));
    }

    /* SECCIÓN: PRECARGA-VOZ — se dispara YA, con la pantalla de carga
       todavía visible, y `iniciarCarga()` espera su promesa antes de
       esconderse. El motor se prepara en Rust (app) o en el worker (web). */
    motorVozListo = (window.Voz && Voz.calentarMotor)
      ? Promise.resolve().then(() => Voz.calentarMotor()).catch(() => false)
      : Promise.resolve(true);

    window.Diag("[" + (window.__BUILD_STAMP__ || "sin marca") + "] esc=" + (window.Voz && Voz.escritorio) +
                " · esc=" + (window.Voz ? String(Voz.escritorio) : "s/Voz") +
                " · proto=" + location.protocol +
                " · tauri=" + (window.__TAURI_INTERNALS__ ? "si" : "no"));

    // Registro de errores: sirve para diagnosticar la app empaquetada
    // (verlos con: WEBKIT_DEBUG=1 ./pictoamigos)
    window.addEventListener("error", (e) => {
      console.error("[PictoAmigos] error:", e.message, "|", e.filename, ":", e.lineno);
      cajaDiag.hidden = false;   // se muestra SOLO si hay un error
      window.Diag && window.Diag("ERROR: " + e.message + " (" + e.lineno + ")" +
        (e.error && e.error.stack ? " · " + String(e.error.stack).split("\n").slice(0, 3).join(" / ") : ""));
    });
    window.addEventListener("unhandledrejection", (e) => {
      console.error("[PictoAmigos] promesa rechazada:", e.reason);
    });

    // El primer toque desbloquea el audio (requisito de los navegadores)
    const desbloquear = () => { Voz.desbloquearAudio(); };
    window.addEventListener("pointerdown", desbloquear, { once: true });
    window.addEventListener("keydown", desbloquear, { once: true });

    // INSTALAR COMO APP (solo en el navegador; ver SECCIÓN: INSTALAR-WEBAPP)
    prepararInstalacionWeb();

    // PRECARGA: en la app de escritorio se cargan los MP3 y se calienta el
    // reproductor (GStreamer) desde que se abre, para que el primer clic en
    // una tarjeta suene YA (antes tardaba 9-10 s en escanear plugins).
    if (window.Voz && Voz.precargar) {
      setTimeout(() => { try { Voz.precargar(); } catch (e) {} }, 300);
    }

    // Botón de la cabecera: la CASITA vuelve siempre al menú principal
    document.getElementById("boton-volver").addEventListener("click", () => {
      if (estado.pantalla !== PANTALLA_INICIAL) irA(PANTALLA_INICIAL);
    });
    document.getElementById("boton-ajustes").addEventListener("click", () => {
      if (estado.pantalla !== "ajustes") irA("ajustes");
    });
    /* SECCIÓN: CREDITO-ARASAAC — el botón del menú de cabecera abre Créditos
       y licencias (v0.3.30, sugerencia de ARASAAC). */
    const botonCreditos = document.getElementById("boton-creditos");
    if (botonCreditos) {
      botonCreditos.addEventListener("click", () => {
        if (estado.pantalla !== "creditos") irA("creditos");
      });
    }
    /* ======================================================================
       SECCIÓN: MENU-CABECERA — las3 rayitas abren/cierran el desplegable que
       contiene Herramientas, Ajustes y Créditos ARASAAC (están DENTRO en el HTML: mismos id y
       mismos manejadores; mover un nodo por el DOM NO pierde los listeners).
       Se cierra al tocar fuera, con Escape y al elegir una opción.
       ==================================================================== */
    const botonMenu = document.getElementById("boton-menu");
    const desplegable = document.getElementById("desplegable-cabecera");
    if (botonMenu && desplegable) {
      const cerrar = () => {
        desplegable.hidden = true;
        botonMenu.setAttribute("aria-expanded", "false");
      };
      botonMenu.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const abierto = desplegable.hidden;
        desplegable.hidden = !abierto;
        botonMenu.setAttribute("aria-expanded", String(abierto));
        if (abierto) window.Diag && Diag("menú de cabecera abierto");
      });
      document.addEventListener("click", (ev) => {
        if (desplegable.hidden) return;
        if (desplegable.contains(ev.target)) return;
        if (ev.target === botonMenu || botonMenu.contains(ev.target)) return;
        cerrar();
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") cerrar();
      });
      desplegable.addEventListener("click", () => setTimeout(cerrar, 0));
    }

    /* SECCIÓN: HERRAMIENTAS — el botón de al lado abre las herramientas del
       adulto (Pizarra, Primero – Después, Imprimir Pictos). */
    const botonHerr = document.getElementById("boton-herramientas");
    if (botonHerr) {
      botonHerr.addEventListener("click", () => {
        if (estado.pantalla !== "herramientas") irA("herramientas");
      });
    }

    /* ======================================================================
       SECCIÓN: WASM — la lógica de Contenido vive en Rust y llega como WASM
       (js/wasm/, compilado con tools/build-wasm.sh). Hay que ESPERARLA antes
       del primer render: todas las pantallas llaman a Contenido.idDe/buscar de
       forma síncrona. La pantalla de carga sigue visible mientras se descarga
       y compila (~493 KB; en local casi instantáneo).
       ==================================================================== */

    render();

    // PANTALLA-DE-CARGA: se oculta cuando las imágenes de la primera pantalla
    // han llegado (o a los 6 s como máximo, por si no hay red). Se muestra
    // al menos 700 ms para que no parpadee.
    iniciarCarga();

    // PWA: solo en el navegador. En la app empaquetada todo es local y el
    // Service Worker solo podría servir contenido cacheado antiguo: se omite
    // su registro y se desregistra el que hubiera de versiones anteriores.
    if ("serviceWorker" in navigator) {
      const enEscritorio = !!(window.Voz && Voz.escritorio);
      window.addEventListener("load", () => {
        if (enEscritorio) {
          navigator.serviceWorker.getRegistrations()
            .then((rs) => rs.forEach((r) => r.unregister()))
            .catch(() => {});
          return;
        }
        navigator.serviceWorker.register("sw.js")
          .catch((err) => console.warn("Sin modo offline:", err));
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

})();

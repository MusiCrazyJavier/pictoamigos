/* ============================================================================
   SECCIÓN: COMPONENTES-UI  (js/ui.js)
   ---------------------------------------------------------------------------
   Qué controla: las piezas gráficas reutilizables (tarjetas, botones, avisos).
   Si quieres cambiar CÓMO se ve una tarjeta de pictograma, cambia aquí.
   API pública:
     UI.urlPicto(id, tam)              -> URL de la imagen ARASAAC
     UI.imagenPicto(id, texto, tam)    -> elemento <img> con respaldo de texto
     UI.tarjetaPictograma(opciones)    -> tarjeta redondeada grande (niveles)
     UI.tarjetaPalabra(opciones)       -> tarjeta de opción (pantalla de frases)
     UI.tarjetaNivel(nivel, onClic)    -> tarjeta de nivel (home)
     UI.boton(texto, clase, onClic)    -> botón redondeado
     UI.barajar(array)                 -> copia desordenada
     UI.anunciar(texto)                -> aviso para lectores de pantalla
     UI.mostrarAviso(texto)            -> aviso flotante visible
   Reglas de diseño (no romper):
     - Esquinas redondeadas: la clase .tarjeta aplica border-radius.
     - Objetivo táctil mínimo: 72px de alto (accesibilidad motriz).
     - Nunca usar colores vivos de fondo ni parpadeos.
   ========================================================================== */

window.UI = (function () {

  const CDN = "https://static.arasaac.org/pictograms/";

  /* Pictogramas EMPAQUETADOS (carpeta pictos/): WebP sin pérdida generados con
     tools/preparar-pictos.py. Van dentro de la app para que salgan al instante
     y funcionen sin internet (~45 % menos peso que PNG y un solo tamaño por
     tarjeta: 300 px; solo las imágenes grandes de FRASES usan 500 px).
     Si falta alguno (p. ej. una palabra nueva sin generar), se intenta el CDN
     de ARASAAC (PNG); si tampoco hay red, queda el texto en su lugar.
     Licencia de estas imágenes: CC BY-NC-SA — © Gobierno de Aragón,
     creadas por Sergio Palao para ARASAAC (ver Ajustes → Créditos). */
  function urlPicto(id, tam = 300) {
    if (!id) return null;
    return "pictos/" + id + "_" + tam + ".webp";
  }
  function urlCdn(id, tam = 300) {
    // El CDN sirve tamaños concretos; el proyecto usa 300 y 500 (verificados).
    return CDN + id + "/" + id + "_" + tam + ".png";
  }

  /** <img> con respaldo: local → CDN → texto. */
  function imagenPicto(id, texto, tam = 300) {
    const caja = document.createElement("span");
    caja.className = "contenedor-imagen";
    const src = urlPicto(id, tam);
    if (!src) { caja.classList.add("sin-imagen"); caja.textContent = texto || ""; return caja; }

    const img = document.createElement("img");
    img.className = "pictograma";
    img.src = src;
    img.alt = texto || "";
    // Carga diferida: con miles de pictogramas solo se piden los que entran
    // en pantalla; el resto llega solo y queda en la caché del SW.
    img.decoding = "async";
    img.loading = "lazy";
    img.draggable = false;
    let intentoCdn = false;
    img.addEventListener("error", function () {
      //1) si falla la local, se prueba el CDN de ARASAAC
      if (!intentoCdn && id) {
        intentoCdn = true;
        img.src = urlCdn(id, tam);
        return;
      }
      //2) si falla también el CDN: texto en su lugar
      caja.classList.add("sin-imagen");
      caja.textContent = texto || "";
    });
    caja.appendChild(img);
    return caja;
  }

  /* ======================================================================
     SECCIÓN: ETIQUETA-AJUSTADA — si el texto no cabe en UNA línea, se baja la
     fuente (mínimo12 px) en vez de hacer dos. Motivo medido: «Formar Frases»
     (2 líneas) alzaba SU fila y las demás tarjetas del HOME quedaban más
     bajas — «Familia» y «Necesidades» se veían más pequeños que «Comunicación».
     El ancho lo da el CSS (`max-width:100%` + `white-space:nowrap`), así que
     aquí solo hay que ir bajando el tamaño hasta que quepa. Se vuelve a medir
     al cambiar el tamaño de la ventana (ResizeObserver).
     ==================================================================== */
  const MINIMO_ETIQUETA = 12;             // px; por debajo no se lee

  /* ======================================================================
     SECCIÓN: ETIQUETA-AJUSTADA — si el texto no cabe en UNA línea, se baja la
     fuente (mínimo12 px) en vez de hacer dos (con dos, esa tarjeta alzaba SU
     fila y las demás quedaban más bajas: «Familia» más pequeña que
     «Comunicación»).

     CÓMO SE MIDE: con un ELEMENTO OCULTO del propio DOM, no con canvas.
     · Un Range sobre la etiqueta mentía: al ser `display:flex` devolvía el
       ancho de la CAJA y no el del texto → «creía» que cabía (texto cortado).
     · `canvas.measureText` tampoco es fiable en todos los dispositivos: en
       el móvil del autor la mayoría de palabras largas seguían cortándose
       (otras métricas de fuente).
     El medidor oculto hereda el MISMO `font` (peso, familia, tamaño) y
     `letter-spacing` que la etiqueta real, así que lo que mide es exactamente
     lo que se va a pintar.
     ==================================================================== */
  const MEDIDOR = document.createElement("span");
  MEDIDOR.setAttribute("aria-hidden", "true");
  Object.assign(MEDIDOR.style, {
    position: "fixed",
    left: "-99999px",
    top: "0",
    whiteSpace: "nowrap",
    visibility: "hidden",
    pointerEvents: "none"
  });
  document.body.appendChild(MEDIDOR);

  /** Ancho que tendría `texto` con el MISMO estilo que la etiqueta `el`,
   *  medido SIEMPRE a tamaño base: si se midiera con la etiqueta ya reducida,
   *  saldría más estrecho de lo real y el cálculo devolvería un tamaño
   *  demasiado grande (texto cortado otra vez). */
  function anchoConEstilo(el, texto, base) {
    const cs = getComputedStyle(el);
    MEDIDOR.style.fontFamily = cs.fontFamily;
    MEDIDOR.style.fontSize = base + "px";      // tamaño BASE (el del CSS)
    MEDIDOR.style.fontWeight = cs.fontWeight;
    MEDIDOR.style.fontStyle = cs.fontStyle;
    MEDIDOR.style.letterSpacing = cs.letterSpacing;
    MEDIDOR.textContent = texto;
    return MEDIDOR.getBoundingClientRect().width;
  }

  function ajustarEtiqueta(el) {
    if (!el || el.__ajustada) return;      // una sola pasada por etiqueta
    el.__ajustada = true;
    el.setAttribute("data-ajustada", "1");
    let base = null;

    const aplicar = () => {
      const max = el.clientWidth;          // width:100% → el ancho de la tarjeta
      if (!max) return;                    // aún no está en pantalla
      if (base === null) {
        const cs = getComputedStyle(el);
        base = parseFloat(cs.fontSize) || 18;
      }
      const texto = el.textContent || "";
      if (!texto) return;
      // ancho a tamaño base → escala lineal: si a `base` ocupa W, a `size`
      // ocupa W*size/base → el mayor size que cabe es base*max/W
      const anchoBase = anchoConEstilo(el, texto, base);
      if (anchoBase <= 0) return;
      let size = Math.floor(base * (max - 2) / anchoBase);
      if (size > base) size = base;        // nunca por encima del CSS
      if (size < MINIMO_ETIQUETA) size = MINIMO_ETIQUETA;
      const px = size + "px";
      if (el.style.fontSize !== px) el.style.fontSize = px;   // solo si cambia
    };

    requestAnimationFrame(aplicar);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(aplicar).catch(() => {});
    }
  }

  /* Un SOLO oyente de resize para todas las etiquetas: se re-miden con
     retardador; se buscan por `data-ajustada` para no acumular referencias. */
  let reajustePendiente = false;
  window.addEventListener("resize", () => {
    if (reajustePendiente) return;
    reajustePendiente = true;
    requestAnimationFrame(() => {
      reajustePendiente = false;
      document.querySelectorAll(".etiqueta[data-ajustada]").forEach(el => {
        el.style.fontSize = "";            // volver al tamaño del CSS y re-medir
        el.__ajustada = false;
        ajustarEtiqueta(el);
      });
    });
  });

  function construir({ clase, etiqueta, picto, texto, tam, color, onClic, aria }) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = clase;
    if (color) b.style.background = color;
    if (aria) b.setAttribute("aria-label", aria);

    if (picto) b.appendChild(imagenPicto(picto, texto, tam || 300));

    const t = document.createElement("span");
    t.className = "etiqueta";
    t.textContent = texto || "";
    b.appendChild(t);
    ajustarEtiqueta(t);

    b.addEventListener("click", (ev) => { ev.preventDefault(); onClic && onClic(ev); });
    return b;
  }

  /* ==========================================================================
     SECCIÓN: BOTÓN-DE-MICRÓFONO
     --------------------------------------------------------------------------
     Tarjeta de pictograma con un botón de micrófono encima (esquina superior
     derecha) para practicar la pronunciación. El botón es un hermano de la
     tarjeta (nunca un botón dentro de otro botón: eso no es válido en HTML).
     ======================================================================== */
  const ICONO_MICROFONO =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-5 5.91V20h3a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h3v-2.59A6 6 0 0 1 6 11.5h2a4 4 0 1 0 8 0h2z"/></svg>';

  function botonMic(palabra, onMic) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton-mic";
    b.innerHTML = ICONO_MICROFONO;
    b.setAttribute("aria-label", "Practicar la pronunciación de " + palabra);
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();                 // que no abra/nombre la tarjeta
      onMic && onMic(palabra, b);
    });
    return b;
  }

  /** Tarjeta grande con pictograma + palabra (pantalla de nivel). */
  function tarjetaPictograma({ palabra, pictoId, onClic, onMic }) {
    const tarjeta = construir({
      clase: "tarjeta tarjeta-pictograma",
      picto: pictoId,
      texto: palabra,
      tam: 300,
      aria: "Pronunciar " + palabra,
      onClic
    });
    if (!onMic) return tarjeta;

    const envoltura = document.createElement("div");
    envoltura.className = "envoltura-tarjeta";
    envoltura.appendChild(tarjeta);
    envoltura.appendChild(botonMic(palabra, onMic));
    return envoltura;
  }

  /** Tarjeta de opción de palabra (pantalla formar frases). */
  function tarjetaPalabra({ palabra, pictoId, onClic, claseExtra }) {
    return construir({
      clase: "tarjeta tarjeta-palabra" + (claseExtra ? " " + claseExtra : ""),
      picto: pictoId,
      texto: palabra,
      tam: 300,
      aria: "Palabra " + palabra,
      onClic
    });
  }

  /** Tarjeta de nivel del home. */
  function tarjetaNivel(nivel, onClic) {
    // La miniatura puede ser una palabra del vocabulario de siempre o del nivel
    // Medio/Avanzado (ver SECCIÓN: NIVEL-DE-CONTENIDO).
    const idPicto = (window.PICTOS && window.PICTOS[nivel.icono]) ||
                    (window.Contenido && Contenido.idDe(nivel.icono)) || null;
    const b = construir({
      clase: "tarjeta tarjeta-nivel",
      picto: idPicto,
      texto: nivel.nombre,
      tam: 300,
      color: nivel.color,
      aria: "Abrir nivel " + nivel.nombre,
      onClic
    });
    return b;
  }

  function boton(texto, clase, onClic) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boton " + (clase || "");
    b.textContent = texto;
    b.addEventListener("click", (ev) => { ev.preventDefault(); onClic && onClic(ev); });
    return b;
  }

  function barajar(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function anunciar(texto) {
    const n = document.getElementById("anuncio");
    if (n) { n.textContent = ""; setTimeout(() => { n.textContent = texto; }, 30); }
  }

  let temporizadorAviso = null;
  function mostrarAviso(texto) {
    const n = document.getElementById("aviso");
    if (!n) return;
    n.textContent = texto;
    n.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { n.hidden = true; }, 2200);
    anunciar(texto);
  }

  /* ==========================================================================
     SECCIÓN: FELICITACIONES
     --------------------------------------------------------------------------
     Animación breve de premio cuando el niño pronuncia bien, y burbuja suave
     de "otra vez" cuando hay que repetir. Nada de castigos ni colores rojos.
     ======================================================================== */
  const PARTICULAS = ["★", "♥", "✦", "●", "✚"];

  function felicitar(contenedor, texto) {
    if (!contenedor) return;
    contenedor.classList.add("con-celebracion");

    const caja = document.createElement("div");
    caja.className = "celebracion";
    caja.setAttribute("aria-hidden", "true");

    const distintivo = document.createElement("span");
    distintivo.className = "distintivo-exito";
    distintivo.textContent = texto || "¡Muy bien!";
    caja.appendChild(distintivo);

    const reducido = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reducido) {
      for (let i = 0; i < 12; i++) {
        const p = document.createElement("span");
        p.className = "chispa";
        p.textContent = PARTICULAS[i % PARTICULAS.length];
        p.style.left = (6 + Math.random() * 88) + "%";
        p.style.setProperty("--retraso", (Math.random() * 0.35).toFixed(2) + "s");
        p.style.setProperty("--giro", (Math.random() * 60 - 30).toFixed(0) + "deg");
        caja.appendChild(p);
      }
    }
    contenedor.appendChild(caja);
    setTimeout(() => {
      caja.remove();
      contenedor.classList.remove("con-celebracion");
    }, 1700);
  }

  /** Burbuja corta de aviso sobre la tarjeta ("¡Otra vez!", "Permite el micrófono"). */
  function burbuja(contenedor, texto, larga) {
    if (!contenedor) return;
    const vieja = contenedor.querySelector(".burbuja");
    if (vieja) vieja.remove();
    const b = document.createElement("span");
    b.className = "burbuja" + (larga ? " burbuja-larga" : "");
    b.textContent = texto;
    b.setAttribute("role", "status");
    contenedor.appendChild(b);
    setTimeout(() => b.remove(), larga ? 3200 : 1900);
  }

  /* ==========================================================================
     SECCIÓN: VIBRACION-ANDROID — vibración con niveles (Ajustes → Vibración)
     ---------------------------------------------------------------------------
     En el WebView de Android `navigator.vibrate` no mueve el motor (se queda
     silencioso aunque esté el permiso VIBRATE). En la APP Android se llama al
     plugin Kotlin `vibrar` (VibrarPlugin.kt → Vibrator del sistema) con
     duración + amplitud; en la web normal se usa `navigator.vibrate` como
     respaldo. En escritorio no hace nada.

     Niveles (se guardan en localStorage `pictoamigos.vibracion`):
       off    → apagada
       suave  → 70 % de duración, amplitud 120
       normal → duración normal, amplitud 200 (por defecto)
       fuerte → 150 % de duración, amplitud 255
     `probarVibracion()` devuelve un texto con el resultado o el error REAL
     del plugin (para el botón «Probar vibración» de Ajustes).
     ========================================================================== */
  const CLAVE_VIBRACION = "pictoamigos.vibracion";
  const VIBRACION_NIVELES = {
    off:    { nombre: "Apagada", factor: 0,   amplitud: 0   },
    suave:  { nombre: "Suave",   factor: 0.7, amplitud: 120 },
    normal: { nombre: "Normal",  factor: 1,   amplitud: 200 },
    fuerte: { nombre: "Fuerte",  factor: 1.5, amplitud: 255 }
  };

  function vibracionNivel() {
    try {
      const g = localStorage.getItem(CLAVE_VIBRACION);
      if (g && VIBRACION_NIVELES[g]) return g;
    } catch (e) {}
    return "normal";
  }

  function vibracionConfigurar(nivel) {
    if (!VIBRACION_NIVELES[nivel]) return false;
    try { localStorage.setItem(CLAVE_VIBRACION, nivel); } catch (e) {}
    return true;
  }

  function esAndroid() {
    return typeof navigator !== "undefined" &&
      /Android/i.test(navigator.userAgent || "");
  }

  function vibracionDisponible() {
    return esAndroid() || typeof navigator.vibrate === "function" ||
      !!(window.__TAURI_INTERNALS__ && window.Voz && Voz.movil);
  }

  function textoError(e) {
    if (!e) return "error desconocido";
    if (typeof e === "string") return e;
    if (e.message) return String(e.message);
    try { return JSON.stringify(e); } catch (_) { return String(e); }
  }

  /** Devuelve la promesa de invocación nativa en Android o null si no aplica. */
  function vibrarNativo(ms, amplitud) {
    const TI = window.__TAURI_INTERNALS__;
    if (!TI || typeof TI.invoke !== "function" || !esAndroid()) return null;
    return TI.invoke("plugin:vibrar|tick", { duracion: ms, amplitud: amplitud });
  }

  function vibrar(duracion) {
    const nivel = vibracionNivel();
    if (nivel === "off") return;
    const cfg = VIBRACION_NIVELES[nivel];
    const ms = Math.max(1, Math.min(200, Math.round((duracion || 30) * cfg.factor)));
    let p = null;
    try { p = vibrarNativo(ms, cfg.amplitud); } catch (e) {
      window.Diag && Diag("vibrar: " + textoError(e));
    }
    if (p) {
      if (p.catch) p.catch((e) => {
        window.Diag && Diag("vibrar: " + textoError(e));
      });
      return;
    }
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  /** Botón «Probar vibración»: devuelve un texto legible con el resultado
      y el estado del sistema (háptica/vibración/ahorro/silencio). */
  async function probarVibracion() {
    const nivel = vibracionNivel();
    if (nivel === "off") return "Vibración apagada";
    const cfg = VIBRACION_NIVELES[nivel];
    const ms = Math.max(1, Math.min(200, Math.round(90 * cfg.factor)));
    let p = null;
    try { p = vibrarNativo(ms, cfg.amplitud); } catch (e) {
      return "No se pudo vibrar: " + textoError(e);
    }
    if (p) {
      try {
        await p;
        let extra = "";
        try {
          const TI = window.__TAURI_INTERNALS__;
          const st = TI && TI.invoke ? await TI.invoke("plugin:vibrar|estado") : null;
          if (st) {
            if (st.sdk) extra = " · Android " + st.sdk;
            const avisos = [];
            if (st.tieneVibrador === false) avisos.push("el móvil dice que no tiene vibrador");
            if (st.haptica === false) avisos.push("vibración táctil del sistema desactivada");
            if (st.vibrar === false) avisos.push("vibración del sistema desactivada");
            if (st.ahorro) avisos.push("ahorro de batería activo");
            if (avisos.length) extra += " · " + avisos.join(", ");
          }
        } catch (_) {}
        return "Vibración nativa enviada (" + cfg.nombre.toLowerCase() + ", " + ms + " ms)" + extra;
      } catch (e) {
        return "No se pudo vibrar: " + textoError(e);
      }
    }
    if (navigator.vibrate) {
      try {
        const ok = navigator.vibrate(ms);
        return ok
          ? "Vibración web enviada (" + cfg.nombre.toLowerCase() + ", " + ms + " ms)"
          : "El navegador no ha vibrado";
      } catch (e) {
        return "No se pudo vibrar: " + textoError(e);
      }
    }
    return "Este dispositivo no tiene vibración disponible";
  }

  /* ==========================================================================
     SECCIÓN: PUERTA-DE-ADULTO  (js/ui.js)
     ---------------------------------------------------------------------------
     Panel con una multiplicación aleatoria que hay que acertar antes de activar
     algo: secciones sensibles (Autocuidado, Temas sensibles), Modo Docente y
     Imprimir Pictos.

     Antes había TRES copias del mismo panel (dos dentro de Ajustes y una en
     Imprimir Pictos) y cada una con su texto: si se cambiaba una, las otras se
     quedaban antiguas. Ahora hay UNA.

       UI.puertaAdulto({
         contenedor,        // dónde se monta (la fila o la pantalla)
         aviso,             // línea de arriba (opcional)
         textoEntrar,       // botón correcto ("Activar" por defecto)
         textoCancelar,     // botón de atrás ("Cancelar" por defecto)
         alEntrar,          // callback si acierta
         alCancelar         // callback si cancela (opcional)
       })
     ======================================================================== */
  function puertaAdulto({ contenedor, aviso, textoEntrar, textoCancelar,
                          alEntrar, alCancelar }) {
    if (!contenedor) return null;
    if (contenedor.querySelector(".puerta-adulto")) return null;   // ya hay una

    const a = 4 + Math.floor(Math.random() * 6);      // 4..9
    const b = 3 + Math.floor(Math.random() * 6);      // 3..8

    const panel = document.createElement("div");
    panel.className = "puerta-adulto";

    const lineaAviso = document.createElement("p");
    lineaAviso.className = "nota-ajustes";
    lineaAviso.textContent = aviso ||
      "Puerta de adulto: confirma antes de mostrar el contenido.";

    const pregunta = document.createElement("p");
    pregunta.className = "pregunta-adulto";
    pregunta.textContent = `¿Cuánto es ${a} × ${b}?`;

    const campo = document.createElement("input");
    campo.type = "number";
    campo.inputMode = "numeric";
    campo.min = "0";
    campo.setAttribute("aria-label", "Respuesta");

    const avisos = document.createElement("span");
    avisos.className = "nota-ajustes";

    const botones = document.createElement("div");
    botones.className = "acciones";
    const entrar = UI.boton(textoEntrar || "Activar", "boton-primario", () => {
      if (Number(campo.value) === a * b) {
        panel.remove();
        if (alEntrar) alEntrar();
      } else {
        avisos.textContent = "Respuesta incorrecta. Inténtalo de nuevo.";
        campo.value = "";
        campo.focus();
      }
    });
    const cancelar = UI.boton(textoCancelar || "Cancelar", "boton-secundario", () => {
      panel.remove();
      if (alCancelar) alCancelar();
    });
    botones.append(entrar, cancelar);

    panel.append(lineaAviso, pregunta, campo, avisos, botones);
    contenedor.appendChild(panel);
    campo.focus();
    return panel;
  }

  return { urlPicto, imagenPicto, tarjetaPictograma, tarjetaPalabra, tarjetaNivel,
           boton, botonMic, barajar, anunciar, mostrarAviso, felicitar, burbuja,
           vibrar, vibracionNivel, vibracionConfigurar, vibracionDisponible,
           probarVibracion, puertaAdulto };
})();

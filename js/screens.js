/* ============================================================================
   SECCIÓN: PANTALLAS  (js/screens.js)
   ---------------------------------------------------------------------------
   Qué controla: el contenido y el comportamiento de CADA pantalla.
   Pantallas incluidas (con su nombre para dar indicaciones a una IA):
     1) SECCIÓN: PANTALLA-HOME     -> menú con los niveles + "Formar Frases"
     2) SECCIÓN: PANTALLA-NIVEL    -> rejilla de pictogramas que suenan al tocarlos
     3) SECCIÓN: PANTALLA-FRASES   -> arma frases de 3 a 4 palabras
     4) SECCIÓN: PANTALLA-AJUSTES  -> velocidad de voz, micrófono, exigencia,
                                      descarga sin conexión, probar voz
   API:  Pantallas.home(ctx) / nivel(ctx) / frases(ctx) / ajustes(ctx)
   ctx = { irA(pantalla, datos), estado }   (lo crea js/main.js)
   Reglas (no romper):
     - Tocar cualquier pictograma debe pronunciar su palabra.
     - Las tarjetas conservan esquinas redondeadas (SECCIÓN: SISTEMA-DISEÑO).
     - La navegación es con el botón de la casita (menú principal): no hay
       gestos de deslizar (SECCIÓN: GESTOS-NAVEGACION eliminada).
   ========================================================================== */

window.Pantallas = (function () {

  /** Umbral de ARRASTRE en píxeles. Por debajo es un toque. Antes eran8 px
      y el temblor natural del dedo en el móvil bastaba para arrancar el
      arrastre (y entonces el click posterior de la ✕ se descartaba). */
  const UMBRAL_ARRASTRE = 14;

  const P = window.PICTOS;
  // Una palabra puede estar en el vocabulario de siempre (PICTOS), en el del
  // nivel Medio (PICTOS_MEDIO) o en el catálogo del nivel Avanzado (CATALOGO).
  const idDe = (clave) =>
    (P && P[clave]) || (window.Contenido && Contenido.idDe(clave)) || null;

  /** Sub-niveles de la sección restringida que están ACTIVADOS ahora mismo.
   *  Cada sub-nivel declara su grupo: "autocuidado" (Mi cuerpo, Higiene) o
   *  "sensibles" (Público y privado, Límites y seguridad, Pubertad).
   *  Ver SECCIÓN: DATOS-CUERPO-Y-SEGURIDAD y SECCIÓN: PUERTA-DE-ADULTO. */
  function nivelesRestringidos() {
    if (!window.Cuerpo || !window.CUERPO_NIVELES) return [];
    return window.CUERPO_NIVELES.filter(n => Cuerpo.grupoActivo(n.grupo));
  }

  /** Todos los niveles del HOME: los normales + los del nivel Medio + los
   *  restringidos activados. Ver SECCIÓN: NIVEL-DE-CONTENIDO. */
  /* Niveles del HOME FUSIONADOS por tema.
     Al activar Medio/Avanzado aparecen niveles con el mismo tema que uno ya
     existente (p. ej. "Animales" de Básico con12 palabras y "Animales" de
     Medio con28). Sin fusión salían DOS tarjetas "Animales" con palabras
     repetidas y el HOME se llenaba.
     REGLA: una sola tarjeta por tema; las palabras nuevas se SUMAN a la que
     ya está. Fusiona también los nombres que empiezan por el mismo
     ("Comidas" + "Comidas y bebidas", "Escuela" + "Escuela y juegos").
     Devuelve { base, nuevos }: `base` son los temas de siempre (ya
     fusionados, en su orden) y `nuevos` los que sí son temas aparte. */
  function nivelesFusionados() {
    const norm = (t) => String(t || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const copia = (n) => Object.assign({}, n, { palabras: (n.palabras || []).slice() });

    const base = (window.NIVELES || []).map(copia);

    // ¿existe ya un tema con ese nombre (o que empieza por él)?
    const buscar = (nombre) => {
      const k = norm(nombre);
      return base.find(x => {
        const kx = norm(x.nombre);
        return kx === k ||
               (k.length >= 4 && kx.length >= 4 && k.startsWith(kx)) ||
               (k.length >= 4 && kx.length >= 4 && kx.startsWith(k));
      });
    };

    const nuevos = [];
    const extras = (window.Contenido && Contenido.nivelesExtra()) || [];
    extras.map(copia).forEach(n => {
      const destino = buscar(n.nombre);
      if (!destino) { nuevos.push(n); return; }
      (n.palabras || []).forEach(palabra => {
        if (!destino.palabras.includes(palabra)) destino.palabras.push(palabra);
      });
    });
    return { base, nuevos };
  }

  function listaNiveles() {
    const f = nivelesFusionados();
    return f.base.concat(f.nuevos, nivelesRestringidos());
  }

  /* Palolas que usan LOS JUEGOS (Memorama, Puzzle, Contar): los temas visibles
     SIN los niveles que van tras la puerta de adulto. Petición del autor tras
     ver palabras de «Mi cuerpo y mi seguridad» saliendo en el Memorama:
     «excluye los de supervisión con adulto». */
  function nivelesDeJuego() {
    const f = nivelesFusionados();
    return f.base.concat(f.nuevos);
  }

  /** Nombre en español del ajuste de contenido (para los textos del HOME). */
  function nombreNivelContenido() {
    if (!window.Contenido) return "Medio";
    const op = Contenido.opciones().find(o => o.id === Contenido.nivel());
    return op ? op.nombre : "Medio";
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-HOME
     --------------------------------------------------------------------------
     Qué cambia aquí: los botones del menú principal y su texto de bienvenida.
     Para añadir un nivel nuevo, NO edites esta sección: añádelo en
     SECCIÓN: DATOS-NIVELES (js/data/niveles.js).
     ======================================================================== */
  function home(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-home";

    const bienvenida = document.createElement("p");
    bienvenida.className = "texto-bienvenida";
    bienvenida.textContent = "Elige una opción para empezar";
    raiz.appendChild(bienvenida);

    /* ======================================================================
       SECCIÓN: FILTRO-SEP  (dentro de PANTALLA-HOME)
       Solo en MODO DOCENTE (Contenido.modo() === "docente"), que se activa en
       Ajustes tras una puerta de adulto. El niño (modo Alumno, por defecto)
       nunca ve esta fila.

       Los4 Campos Formativos salen de js/data/niveles.js (SECCIÓN:
       CAMPOS-FORMATIVOS-SEP). La clasificación es ORIENTATIVA: la SEP no
       publica un mapeo oficial de temas de app → campo.
       ==================================================================== */
    let filtroCampo = null;
    const esDocente = !!(window.Contenido && Contenido.modo() === "docente");

    if (esDocente && window.CAMPOS_FORMATIVOS) {
      const filaCampos = document.createElement("div");
      filaCampos.className = "fila-campos";
      filaCampos.setAttribute("role", "group");
      filaCampos.setAttribute("aria-label", "Filtrar por Campo Formativo");

      const chips = [];
      const crearChip = (id, texto, color) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip-campo";
        b.textContent = texto;
        b.dataset.campo = id || "";
        if (color) b.style.setProperty("--color-chip", color);
        b.setAttribute("aria-pressed", String(filtroCampo === (id || "")));
        b.addEventListener("click", () => {
          filtroCampo = id || null;
          chips.forEach(x =>
            x.setAttribute("aria-pressed", String(x.dataset.campo === (id || ""))));
          pintarRejilla();
          UI.anunciar("Filtro: " + texto);
        });
        chips.push(b);
        return b;
      };

      filaCampos.appendChild(crearChip(null, "Todos", null));
      window.CAMPOS_FORMATIVOS.forEach(c =>
        filaCampos.appendChild(crearChip(c.id, c.nombre, c.color)));
      raiz.appendChild(filaCampos);
    }

    const rejilla = document.createElement("div");
    rejilla.className = "rejilla-niveles";
    raiz.appendChild(rejilla);

    /* ======================================================================
       SECCIÓN: ZONA-JUEGOS — área especial en el HOME (petición del autor,
       v0.3.15): «por ahora en Home, en lo que salgan más minijuegos, y le
       ponemos un área especial». Va DEBAJO de los niveles y FUERA de
       .rejilla-niveles para que el repintado del filtro (fila Campos
       Formativos) no la borre. De momento hay un juego: MEMORAMA.
       ==================================================================== */
    const zonaJuegos = document.createElement("div");
    zonaJuegos.className = "zona-juegos";

    const tituloJuegos = document.createElement("p");
    tituloJuegos.className = "titulo-zona-juegos";
    tituloJuegos.textContent = "Juegos";

    const rejillaJuegos = document.createElement("div");
    rejillaJuegos.className = "rejilla-juegos";
    rejillaJuegos.appendChild(UI.tarjetaNivel(
      { nombre: "Memorama", icono: "jugar", color: "#FFF3D6" },
      () => ctx.irA("memorama", {})));
    rejillaJuegos.appendChild(UI.tarjetaNivel(
      { nombre: "Puzzle", icono: "cuaderno", color: "#E7F6FF" },
      () => ctx.irA("puzzle", {})));
    rejillaJuegos.appendChild(UI.tarjetaNivel(
      { nombre: "Busca la letra", icono: "leer", color: "#EAF7EC" },
      () => ctx.irA("letras", {})));
    rejillaJuegos.appendChild(UI.tarjetaNivel(
      { nombre: "Atención", icono: "mirar", color: "#F3EAFE" },
      () => ctx.irA("atencion", {})));

    zonaJuegos.append(tituloJuegos, rejillaJuegos);
    raiz.appendChild(zonaJuegos);

    /* Todo el montaje de tarjetas vive aquí dentro para poder REPINTARLO
       cuando se cambia el filtro (los botones de arriba). */
    function pintarRejilla() {
      rejilla.innerHTML = "";

      // Tarjeta especial: Formar Frases (siempre la primera, no se filtra)
      const tarjetaFrases = UI.tarjetaNivel({
        nombre: "Formar Frases",
        icono: "niño",
        color: "#E7F1FF"
      }, () => ctx.irA("frases", { fraseIdx: 0 }));
      tarjetaFrases.classList.add("tarjeta-destacada");
      rejilla.appendChild(tarjetaFrases);

      /* SECCIÓN: NIVEL-DE-CONTENIDO — una tarjeta POR TEMA. Si Medio/Avanzado
         trae un tema que ya está (p. ej. "Animales"), las palabras se SUMAN a
         la tarjeta existente en vez de abrir una segunda; ver
         nivelesFusionados(). */
      const fusion = nivelesFusionados();
      const pasa = (n) => !filtroCampo ||
        (window.campoDeNivel && window.campoDeNivel(n.id) === filtroCampo);

      const base = fusion.base.filter(pasa);
      const nuevos = fusion.nuevos.filter(pasa);

      base.forEach(n => {
        rejilla.appendChild(UI.tarjetaNivel(n, () => ctx.irA("nivel", { nivelId: n.id })));
      });
      if (nuevos.length) {
        const separador = document.createElement("p");
        separador.className = "seccion-restringida";
        separador.textContent = "Más palabras (nivel " + nombreNivelContenido() + ")";
        rejilla.appendChild(separador);
        nuevos.forEach(n => {
          rejilla.appendChild(UI.tarjetaNivel(n, () => ctx.irA("nivel", { nivelId: n.id })));
        });
      }

      /* SECCIÓN: BUSCADOR-DE-CATALOGO — solo en el nivel Avanzado. */
      if (window.Contenido && Contenido.conBuscador()) {
        const tarjetaBuscador = UI.tarjetaNivel(
          { nombre: "Buscar palabras", icono: "hablar", color: "#EEF3F7" },
          () => ctx.irA("catalogo", { q: "" }));
        tarjetaBuscador.classList.add("tarjeta-buscador");
        rejilla.appendChild(tarjetaBuscador);
      }

        /* SECCIÓN: FASE-C — «¿Cómo me siento?» sigue en el HOME: es una
           actividad del niño. Primero – Después e Imprimir Pictos se han
           mudado a la pantalla Herramientas (SECCIÓN: PANTALLA-HERRAMIENTAS).
           La CREACIÓN de agendas va tras la puerta de adulto (dentro de la
           pantalla); usarlas es libre. */
      const tarjetaEmociones = UI.tarjetaNivel(
        { nombre: "¿Cómo me siento?", icono: "cara", color: "#FFE9F2" },
        () => ctx.irA("emociones", {}));
      rejilla.appendChild(tarjetaEmociones);

      /* SECCIÓN: ABECEDARIO — sección nueva en el HOME (petición del autor). */
      rejilla.appendChild(UI.tarjetaNivel(
        { nombre: "Abecedario", icono: "abecedario", color: "#EAF7EC" },
        () => ctx.irA("abecedario", {})));

      /* SECCIÓN: IMPRIMIR-PICTOS — en TODOS los niveles. Detrás de PUERTA DE
         ADULTO: es una herramienta para el adulto, no un juego del niño. */
      // SECCIÓN: DATOS-CUERPO-Y-SEGURIDAD — solo lo que un adulto activó
      const restringidos = nivelesRestringidos();
      if (restringidos.length) {
        const separador = document.createElement("p");
        separador.className = "seccion-restringida";
        separador.textContent = "Sección activada por un adulto";
        rejilla.appendChild(separador);
        restringidos.forEach(n => {
          rejilla.appendChild(UI.tarjetaNivel(n, () => ctx.irA("nivel", { nivelId: n.id })));
        });
      }
    }

    pintarRejilla();

    const pista = document.createElement("p");
    pista.className = "pista-ayuda";
    pista.textContent = "Toca una tarjeta para empezar";
    raiz.appendChild(pista);

    /* SECCIÓN: CREDITO-ARASAAC — cita de atribución VISIBLE al pie del Inicio
       (sugerencia de ARASAAC, v0.3.30): además de Créditos y del menú, la
       cita completa queda a la vista; al tocarla se abren Créditos y licencias. */
    const credito = document.createElement("button");
    credito.type = "button";
    credito.className = "credito-arasaac";
    credito.textContent = "Pictogramas: Sergio Palao · ARASAAC (arasaac.org) · Licencia CC BY-NC-SA";
    credito.title = "Créditos y licencias";
    credito.setAttribute("aria-label",
      "Créditos de los pictogramas: Sergio Palao, ARASAAC, licencia CC BY-NC-SA. Ver créditos y licencias");
    credito.addEventListener("click", () => ctx.irA("creditos", {}));
    raiz.appendChild(credito);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PRACTICA-DE-PRONUNCIACION  (dentro de PANTALLA-NIVEL)
     --------------------------------------------------------------------------
     Qué hace: gestiona el botón de micrófono de cada tarjeta.
       - Escucha, compara con la palabra (SECCIÓN: MICRÓFONO-PRACTICA).
       - Si acierta -> felicitación (SECCIÓN: FELICITACIONES) + "¡Muy bien!".
       - Si falla  -> burbuja "¡Otra vez!" y se vuelve a pronunciar la palabra.
       - Si falla el sistema -> aviso adulto (nunca un castigo para el niño).
     Cómo modificar: textos, duración y animaciones.
     ======================================================================== */
  let practicando = false;
  /* Número de sesión y botón en curso: si se cancela una práctica y empieza
     otra, la promesa VIEJA llega tarde y no debe tocar el estado nuevo. */
  let sesionPractica = 0;
  let botonEscuchando = null;

  /* ======================================================================
     SECCIÓN: BLOQUEO-EN-PRÁCTICA — mientras el micrófono escucha, los toques
     en los pictogramas NO hacen nada: si no, el niño oye la palabra mientras
     espera la respuesta y se confunde (lo pidió el autor). Se puede apagar
     en Ajustes → «Bloquear los pictogramas mientras practicas».
     El botón del MICRÓFONO sigue respondiendo: es el que corta la escucha.
     ==================================================================== */
  function bloquearPractica(on) {
    const v = document.getElementById("vista");
    if (v) v.classList.toggle("bloqueando-practica", !!on);
  }

  function practicar(palabra, boton) {
    if (!window.Mic) return;
    if (practicando) {
      /* SEGUNDO TOQUE EN EL MICRÓFONO: corta la escucha y se sigue con
         normalidad, SIN pasar por «¡Muy bien!» ni «¡Otra vez!». Si el toque
         fue en el micrófono de OTRO picto, se corta el anterior y se pasa a
         practicar el nuevo. */
      const otro = boton !== botonEscuchando;
      const anterior = botonEscuchando;
      if (Mic.cancelar) Mic.cancelar();
      UI.mostrarAviso("Escucha cortada");
      UI.anunciar("Escucha cortada");
      if (otro && anterior) {           // su promesa llegará tarde y se ignora
        anterior.classList.remove("escuchando", "descargando");
        practicando = false;
        bloquearPractica(false);
      } else {
        return;                          // mismo botón: seguimos como si nada
      }
    }
    const miSesion = ++sesionPractica;
    practicando = true;
    botonEscuchando = boton;
    if (Mic.config.bloquear !== false) bloquearPractica(true);

    const envoltura = boton.closest(".envoltura-tarjeta") || boton.parentElement;
    const etiquetaOriginal = boton.getAttribute("aria-label");
    boton.classList.remove("exito", "otra-vez");
    boton.classList.add("escuchando");
    boton.setAttribute("aria-label", "Escuchando: " + palabra);
    UI.anunciar("Escuchando… di: " + palabra);

    const reposicionar = () => {
      practicando = false;
      bloquearPractica(false);
      boton.classList.remove("escuchando", "descargando");
      if (etiquetaOriginal) boton.setAttribute("aria-label", etiquetaOriginal);
    };

    Mic.comprobar(palabra, {
      onProgreso: (p) => boton.classList.toggle("descargando", p > 0 && p < 1)
    })
      .then((res) => {
        if (miSesion !== sesionPractica) return;   // sesión vieja: se ignora
        reposicionar();
        botonEscuchando = null;
        if (res.cancelado) return;        // segundo toque: nada que juzgar
        if (res.ok) {
          boton.classList.add("exito");
          UI.felicitar(envoltura, "¡Muy bien!");
          Voz.hablar("¡Muy bien!");
          UI.vibrar(70);
          UI.anunciar("¡Muy bien! Has dicho " + palabra);
          setTimeout(() => boton.classList.remove("exito"), 2200);
        } else {
          boton.classList.add("otra-vez");
          UI.burbuja(envoltura, "¡Otra vez!");
          // Se enseña qué se oyó (ayuda al adulto a calibrar la exigencia)
          if (res.texto) UI.mostrarAviso("Te oí: «" + res.texto + "»");
          Voz.hablar(palabra);              // vuelve a oír la palabra correcta
          UI.anunciar("Casi. Repite: " + palabra);
          setTimeout(() => boton.classList.remove("otra-vez"), 1800);
        }
      })
      .catch((err) => {
        if (miSesion !== sesionPractica) return;   // sesión vieja
        reposicionar();
        botonEscuchando = null;
        const codigo = (err && err.codigo) || "sin-voz";
        if (codigo === "cancelado") return;   // segundo toque
        const texto = (window.Mic && Mic.mensajes[codigo]) || "¡Otra vez!";

        if (codigo === "sin-permiso") {
          UI.burbuja(envoltura, "Permite el micrófono", true);
          UI.mostrarAviso(texto);
        } else if (codigo === "sin-modelo" || codigo === "sin-biblioteca" ||
                   codigo === "red" || codigo === "modelo-no-encontrado" ||
                   codigo === "modelo-fallo" || codigo === "escritorio-sin-mic") {
          UI.burbuja(envoltura, "Pide ayuda a un adulto", true);
          UI.mostrarAviso(texto);           // instrucción para el adulto
        } else {
          UI.burbuja(envoltura, "¡Otra vez!");
          Voz.hablar(palabra);
        }
        UI.anunciar(texto);
      });
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-NIVEL
     --------------------------------------------------------------------------
     Qué cambia aquí: cómo se comporta la rejilla de pictogramas de un nivel.
     Para cambiar el contenido de un nivel: SECCIÓN: DATOS-NIVELES.
     ======================================================================== */
  function nivel(ctx) {
    const lista = listaNiveles();
    const id = ctx.estado.nivelId || (lista[0] && lista[0].id);
    const indice = Math.max(0, lista.findIndex(n => n.id === id));
    const nivel = lista[indice] || lista[0];

    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-nivel";

    const cabecera = document.createElement("div");
    cabecera.className = "cabecera-nivel";
    const h2 = document.createElement("h2");
    h2.textContent = nivel.nombre;
    const contador = document.createElement("span");
    contador.className = "contador";
    contador.textContent = `Nivel ${indice + 1} de ${lista.length}`;
    cabecera.append(h2, contador);
    raiz.appendChild(cabecera);

    const rejilla = document.createElement("div");
    rejilla.className = "rejilla-pictogramas";
    /* SECCIÓN: DENSIDAD-DE-TARJETAS — si en Ajustes se pidió1/2/3 por fila
       (baja visión, motricidad), la rejilla sale de su modo automático. */
    if (window.Contenido && Contenido.densidad() !== "auto") {
      rejilla.classList.add("densidad-" + Contenido.densidad());
    }
    const puedePracticar = !!(window.Mic && Mic.activo());

    /* ======================================================================
       SECCIÓN: NUMEROS-CON-DEDOS — solo en el nivel «Números»: botón doble
       (Números | Dedos) en la parte superior (petición del autor: «muestra 10
       con dedos no con número; un botón doble para cambiar todos los pictos
       de números a dedos»). Los dibujos son pictos/dedos-N_300.webp, hechos
       con tools/generar-dedos.py. La elección se recuerda en localStorage.
       ====================================================================== */
    const NUMEROS_DEDOS = { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
                            seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
    let conDedos = false;
    if (nivel.id === "numeros") {
      try { conDedos = localStorage.getItem("pictoamigos.numerosDedos") === "1"; } catch (e) {}
    }

    function pintarTarjetas() {
      rejilla.innerHTML = "";
      nivel.palabras.forEach(palabra => {
        const n = NUMEROS_DEDOS[palabra];
        rejilla.appendChild(UI.tarjetaPictograma({
          palabra,
          pictoId: conDedos && n ? ("dedos-" + n) : idDe(palabra),
          onClic: () => {
            Voz.hablar(palabra);
            UI.anunciar(palabra);
          },
          onMic: puedePracticar ? practicar : null
        }));
      });
    }
    pintarTarjetas();
    raiz.appendChild(rejilla);          // ANTES de insertBefore: si no, NotFoundError

    if (nivel.id === "numeros") {
      const barra = document.createElement("div");
      barra.className = "opciones-juego barra-numeros";
      const fila = document.createElement("div");
      fila.className = "fila-opcion-juego";
      const et = document.createElement("span");
      et.className = "etiqueta-opcion";
      et.textContent = "Contar";
      fila.append(et, crearSegmentos(
        [["0", "Números"], ["1", "Dedos"]],
        conDedos ? "1" : "0",
        v => {
          conDedos = v === "1";
          try { localStorage.setItem("pictoamigos.numerosDedos", conDedos ? "1" : "0"); } catch (e) {}
          pintarTarjetas();
        }));
      barra.appendChild(fila);
      raiz.insertBefore(barra, rejilla);
    }

    const pista = document.createElement("p");
    pista.className = "pista-ayuda";
    pista.textContent = puedePracticar
      ? "Toca un pictograma para escucharlo · pulsa el micrófono para practicar"
      : "Toca un pictograma para escucharlo";
    raiz.appendChild(pista);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: BUSCADOR-DE-CATALOGO  (pantalla «catalogo»)
     --------------------------------------------------------------------------
     Qué hace: escribes una palabra y enseña los pictogramas del catálogo de
     ARASAAC que empiezan igual. Solo aparece con el nivel Avanzado
     (SECCIÓN: NIVEL-DE-CONTENIDO).
     El paquete del instalador (--nivel completo) lleva dentro también sus MP3 y sus
     WebP, así que se ven y se oyen sin internet. En un paquete más ligero lo que
     falte lo pide al CDN de ARASAAC y se lo queda (SECCIÓN: PWA-OFFLINE), y la voz
     la pone el dispositivo (SECCIÓN: MOTOR-DE-VOZ). Sin internet y sin copia local
     queda el texto en su lugar (SECCIÓN: COMPONENTES-UI → imagenPicto).
     ======================================================================== */
  function catalogo(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-catalogo";

    const cabecera = document.createElement("div");
    cabecera.className = "cabecera-nivel";
    const h2 = document.createElement("h2");
    h2.textContent = "Buscar palabras";
    cabecera.appendChild(h2);
    raiz.appendChild(cabecera);

    const caja = document.createElement("input");
    caja.type = "search";
    caja.className = "caja-busqueda";
    caja.placeholder = "Escribe una palabra…";
    caja.setAttribute("aria-label", "Buscar palabra en el catálogo");
    caja.autocomplete = "off";
    caja.value = ctx.estado.q || "";
    raiz.appendChild(caja);

    const contador = document.createElement("p");
    contador.className = "contador";
    raiz.appendChild(contador);

    const rejilla = document.createElement("div");
    rejilla.className = "rejilla-pictogramas";
    raiz.appendChild(rejilla);

    const nota = document.createElement("p");
    nota.className = "nota-ajustes";
    nota.textContent = "Estas palabras son del catálogo completo de ARASAAC: su voz y su " +
      "pictograma van incluidos en la app; lo que no esté dentro se descarga y se guarda.";
    raiz.appendChild(nota);

    const pie = document.createElement("div");
    pie.className = "acciones";
    raiz.appendChild(pie);

    let encontradas = [];
    let mostradas = 0;
    const POR_VEZ = 24;

    function pintar() {
      rejilla.innerHTML = "";
      const puedePracticar = !!(window.Mic && Mic.activo());
      encontradas.slice(0, mostradas).forEach(({ palabra, id }) => {
        rejilla.appendChild(UI.tarjetaPictograma({
          palabra,
          pictoId: id,
          onClic: () => { Voz.hablar(palabra); UI.anunciar(palabra); },
          onMic: puedePracticar ? practicar : null
        }));
      });
      pie.innerHTML = "";
      if (!encontradas.length) {
        contador.textContent = caja.value.trim().length < 2
          ? "Escribe al menos dos letras."
          : `No hay palabras del catálogo que empiecen por «${caja.value.trim()}».`;
        return;
      }
      contador.textContent = `${Math.min(mostradas, encontradas.length)} de ` +
        `${encontradas.length} palabras que empiezan por «${caja.value.trim()}»`;
      if (mostradas < encontradas.length) {
        pie.appendChild(UI.boton("Mostrar más", "boton-secundario", () => {
          mostradas += POR_VEZ;
          pintar();
        }));
      }
    }

    function buscar() {
      encontradas = window.Contenido ? Contenido.buscar(caja.value, 400) : [];
      mostradas = POR_VEZ;
      pintar();
    }

    let retardo = null;
    caja.addEventListener("input", () => {
      clearTimeout(retardo);
      retardo = setTimeout(buscar, 180);
    });
    caja.addEventListener("search", buscar);

    buscar();
    setTimeout(() => caja.focus(), 60);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-FRASES
     --------------------------------------------------------------------------
     Qué cambia aquí: la lógica de "arma la frase" (huecos, opciones, aciertos).
     Para cambiar o añadir frases: SECCIÓN: DATOS-FRASES (js/data/frases.js).
     ======================================================================== */

  let estadoFrase = { idx: -1, orden: [], elegidas: [] };

  function prepararFrase(indice) {
    const frases = window.FRASES || [];
    const frase = frases[indice] || frases[0];
    if (!frase) return null;
    if (estadoFrase.idx !== indice) {
      estadoFrase = {
        idx: indice,
        orden: UI.barajar(frase.palabras.map((p, i) => i)),   // opciones desordenadas
        elegidas: []                                          // aciertos acumulados
      };
    }
    return frase;
  }

  function frases(ctx) {
    const frases = window.FRASES || [];
    const indice = ((ctx.estado.fraseIdx || 0) % frases.length + frases.length) % frases.length;
    const frase = prepararFrase(indice);
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-frases";
    if (!frase) { raiz.textContent = "No hay frases. Añade en DATOS-FRASES."; return raiz; }

    /* --- Imagen grande (pista visual de la frase) ---
       SECCIÓN: LEYENDA-DENTRO-DE-LA-ESCENA (petición del autor, v0.3.14):
       la leyenda «Frase X de Y» vive DENTRO del cuadro de la escena (arriba a
       la izquierda, posicionada), no en una fila propia. Al dejar de ocupar
       fila, los recuadros y los pictos SUBEN: medido en 844×390 los botones
       se salían 19 px por debajo del borde, y en 390×844 se cortaba la línea
       de ayuda (23 px). En las dos orientaciones ahora cabe TODO sin scroll. */
    const zonaImagen = document.createElement("div");
    zonaImagen.className = "zona-imagen";

    const contador = document.createElement("div");
    contador.className = "contador";
    contador.textContent = `Frase ${indice + 1} de ${frases.length}`;
    zonaImagen.appendChild(contador);

    zonaImagen.appendChild(imagenEscena(frase));
    raiz.appendChild(zonaImagen);

    /* Pista visual: la ESCENA de la frase (escenas/fXX.png) si existe, que
       interpreta la acción completa; si el fichero falta o no carga, se
       recurre al pictograma de siempre (frase.imagen). */
    function imagenEscena(f) {
      if (!f.escena) return UI.imagenPicto(f.imagen, "", 500);
      const caja = document.createElement("span");
      caja.className = "contenedor-imagen";
      const img = document.createElement("img");
      img.className = "pictograma escena";
      img.alt = f.palabras.map((p) => p.t).join(" ");
      img.decoding = "async";
      img.draggable = false;
      img.addEventListener("error", () => {
        caja.replaceWith(UI.imagenPicto(f.imagen, "", 500));   // respaldo
      });
      img.src = f.escena;
      caja.appendChild(img);
      return caja;
    }

    // --- Huecos donde se colocan las palabras en orden ---
    const huecos = document.createElement("div");
    huecos.className = "huecos";
    frase.palabras.forEach((p, i) => {
      const hueco = document.createElement("div");
      hueco.className = "hueco";
      hueco.dataset.pos = i;
      huecos.appendChild(hueco);
    });
    raiz.appendChild(huecos);

    // --- Opciones de palabras (desordenadas) ---
    const opciones = document.createElement("div");
    opciones.className = "opciones";
    raiz.appendChild(opciones);

    function pintarOpciones() {
      opciones.innerHTML = "";
      estadoFrase.orden.forEach(ind => {
        if (estadoFrase.elegidas.includes(ind)) return;   // ya colocada
        const p = frase.palabras[ind];
        const tarjeta = UI.tarjetaPalabra({
          palabra: p.t,
          pictoId: p.p ? idDe(p.p) : null,
          onClic: () => {
            // Al terminar un arrastre el navegador dispara también un clic:
            // no se debe contar como un toque (ya se resolvió al soltar).
            if (Date.now() < ignorarClicHasta) return;
            alTocarOpcion(ind, tarjeta);
          }
        });
        prepararArrastre(tarjeta, ind);
        opciones.appendChild(tarjeta);
      });
    }

    function pintarHuecos() {
      Array.from(huecos.children).forEach((hueco, i) => {
        hueco.innerHTML = "";
        hueco.classList.remove("lleno", "pulsa");
        const ind = estadoFrase.elegidas[i];
        if (ind === undefined) return;
        const p = frase.palabras[ind];
        hueco.classList.add("lleno");
        if (p.p && idDe(p.p)) hueco.appendChild(UI.imagenPicto(idDe(p.p), p.t, 300));
        const etiqueta = document.createElement("span");
        etiqueta.className = "etiqueta";
        etiqueta.textContent = p.t;
        hueco.appendChild(etiqueta);
        hueco.onclick = () => Voz.hablar(p.t);      // tocar una palabra ya colocada la repite
      });
    }

    function alTocarOpcion(ind, tarjeta) {
      const p = frase.palabras[ind];
      const esperado = estadoFrase.elegidas.length;

      Voz.hablar(p.t);                    // SIEMPRE suena la palabra tocada
      UI.anunciar(p.t);

      if (ind === esperado) {             // acierto: se coloca en el hueco
        estadoFrase.elegidas.push(ind);
        tarjeta.classList.add("colocada");
        setTimeout(() => { pintarHuecos(); pintarOpciones(); comprobar(); }, 180);
      } else {                            // error: feedback suave, sin castigo
        tarjeta.classList.remove("sacudir");
        void tarjeta.offsetWidth;
        tarjeta.classList.add("sacudir");
        const hueco = huecos.children[esperado];
        if (hueco) { hueco.classList.remove("pulsa"); void hueco.offsetWidth; hueco.classList.add("pulsa"); }
      }
    }

    /* ======================================================================
       SECCIÓN: ARRASTRAR-Y-SOLTAR  (Formar Frases)
       ----------------------------------------------------------------------
       Qué hace: además de tocar (que sigue funcionando igual), el niño puede
       ARRASTRAR la tarjeta hasta el hueco.
         - Acierto -> la tarjeta se queda en el hueco y el hueco queda en
                      VERDE tenue  (ver .hueco.lleno en css/styles.css).
         - Fallo   -> la tarjeta VUELVE a su sitio y el hueco parpadea en
                      ROJO tenue, SOLO las líneas (.hueco.error).
         - Soltar en el vacío -> vuelve sola, sin aviso.
       Cómo funciona: se arrastra una copia (el "fantasma") con position:fixed,
       para no pelearse con el layout; la tarjeta original solo se atenúa.
       Nota: pointer events = lo mismo con ratón, dedo y lápiz.
       ==================================================================== */
    let arrastre = null;
    let ignorarClicHasta = 0;
    let huecoResaltado = null;

    function prepararArrastre(tarjeta, ind) {
      tarjeta.addEventListener("pointerdown", (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        arrastre = { ind, tarjeta, id: ev.pointerId,
                     x0: ev.clientX, y0: ev.clientY,
                     activo: false, fantasma: null };
        // El dedo/ratón se queda con la tarjeta aunque salga de ella
        try { tarjeta.setPointerCapture(ev.pointerId); } catch (e) {}
      });

      tarjeta.addEventListener("pointermove", (ev) => {
        if (!arrastre || arrastre.id !== ev.pointerId) return;
        if (!arrastre.activo) {
          // Umbral: por debajo de8 px es un toque, no un arrastre
          if (Math.hypot(ev.clientX - arrastre.x0, ev.clientY - arrastre.y0) < UMBRAL_ARRASTRE) return;
          arrastre.activo = true;
          arrastre.fantasma = crearFantasma(arrastre);
          document.body.appendChild(arrastre.fantasma);
          tarjeta.classList.add("arrastrando");
        }
        moverFantasma(arrastre, ev.clientX, ev.clientY);
        resaltarHueco(ev.clientX, ev.clientY);
      });

      const terminar = (ev, cancelado) => {
        if (!arrastre || arrastre.id !== ev.pointerId) return;
        const a = arrastre;
        arrastre = null;
        try { tarjeta.releasePointerCapture(ev.pointerId); } catch (e) {}
        if (!a.activo) return;                 // fue un toque: lo gestiona el clic
        ignorarClicHasta = Date.now() + 500;   // su clic posterior no cuenta
        limpiarResaltado();
        const destino = cancelado ? null : huecoBajo(ev.clientX, ev.clientY);
        if (destino) soltarArrastrado(a, destino);
        else devolverFantasma(a);              // soltó fuera: vuelve sola
      };

      tarjeta.addEventListener("pointerup", terminar);
      tarjeta.addEventListener("pointercancel", (ev) => terminar(ev, true));
    }

    /** Copia flotante de la tarjeta, colocada donde el dedo la cogió. */
    function crearFantasma(a) {
      const r = a.tarjeta.getBoundingClientRect();
      const g = a.tarjeta.cloneNode(true);
      g.classList.remove("arrastrando", "colocada", "sacudir");
      g.classList.add("fantasma-arrastr");
      g.style.width = r.width + "px";
      g.style.height = r.height + "px";
      g.style.transform = `translate(${r.left}px, ${r.top}px)`;
      a.dx = a.x0 - r.left;                    // dónde lo ha cogido
      a.dy = a.y0 - r.top;
      return g;
    }

    function moverFantasma(a, x, y) {
      if (!a.fantasma) return;
      a.fantasma.style.transform =
        `translate(${Math.round(x - a.dx)}px, ${Math.round(y - a.dy)}px)`;
    }

    /** Anima el fantasma hasta (x,y) con la escala indicada y lo quita. */
    function moverFantasmaA(a, x, y, escala, alTerminar) {
      const g = a.fantasma;
      if (!g) { a.tarjeta.classList.remove("arrastrando"); if (alTerminar) alTerminar(); return; }
      g.classList.add("regresando");
      g.style.transform =
        `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${escala})`;
      setTimeout(() => {
        g.remove();
        a.tarjeta.classList.remove("arrastrando");
        if (alTerminar) alTerminar();
      }, 230);
    }

    function devolverFantasma(a, alTerminar) {
      const r = a.tarjeta.getBoundingClientRect();
      moverFantasmaA(a, r.left, r.top, 1, alTerminar);
    }

    function huecoBajo(x, y) {
      const el = document.elementFromPoint(x, y);
      return el && el.closest ? el.closest(".hueco") : null;
    }

    function resaltarHueco(x, y) {
      const h = huecoBajo(x, y);
      if (h === huecoResaltado) return;
      limpiarResaltado();
      huecoResaltado = h;
      if (h) h.classList.add("sobre");
    }

    function limpiarResaltado() {
      if (huecoResaltado) huecoResaltado.classList.remove("sobre");
      huecoResaltado = null;
    }

    function soltarArrastrado(a, hueco) {
      const p = frase.palabras[a.ind];
      const pos = Number(hueco.dataset.pos);
      const esperado = estadoFrase.elegidas.length;
      const acierto = (pos === esperado && a.ind === esperado);

      Voz.hablar(p.t);                   // SIEMPRE suena la palabra soltada
      UI.anunciar(p.t);

      if (acierto) {
        estadoFrase.elegidas.push(a.ind);
        a.tarjeta.classList.add("colocada");      // desaparece de la fila
        const r = hueco.getBoundingClientRect();
        const escala = r.width / (a.fantasma ? a.fantasma.offsetWidth : r.width);
        moverFantasmaA(a, r.left, r.top, escala, () => {
          pintarHuecos(); pintarOpciones(); comprobar();
        });
      } else {
        // FALLO: la tarjeta vuelve a su sitio y el hueco parpadea en rojo
        hueco.classList.remove("error");
        void hueco.offsetWidth;
        hueco.classList.add("error");
        devolverFantasma(a, () => {
          a.tarjeta.classList.remove("sacudir");
          void a.tarjeta.offsetWidth;
          a.tarjeta.classList.add("sacudir");
        });
      }
    }

    function comprobar() {
      if (estadoFrase.elegidas.length !== frase.palabras.length) return;
      const texto = frase.palabras.map(p => p.t).join(" ");
      setTimeout(() => {
        Voz.hablarSecuencia(frase.palabras.map(p => p.t));   // lee la frase
        Voz.sonidoExito();                // campanita suave
        UI.anunciar("Frase completa: " + texto);
        acciones.innerHTML = "";
        const bien = document.createElement("div");
        bien.className = "mensaje-exito";
        bien.textContent = "¡Muy bien!";
        acciones.appendChild(bien);
        acciones.appendChild(UI.boton("Siguiente frase", "boton-primario",
          () => ctx.irA("frases", { fraseIdx: (indice + 1) % frases.length })));
        acciones.appendChild(UI.boton("Repetir frase", "boton-secundario",
          () => Voz.hablarSecuencia(frase.palabras.map(p => p.t))));
      }, 250);
    }

    // --- Botones de acción ---
    const acciones = document.createElement("div");
    acciones.className = "acciones";
    restaurarAcciones();

    function restaurarAcciones() {
      acciones.innerHTML = "";
      acciones.appendChild(UI.boton("Borrar", "boton-secundario", () => {
        estadoFrase.elegidas = []; pintarHuecos(); pintarOpciones(); restaurarAcciones();
      }));
      acciones.appendChild(UI.boton("Repetir frase", "boton-secundario",
        () => Voz.hablarSecuencia(frase.palabras.map(p => p.t))));
      acciones.appendChild(UI.boton("Anterior", "boton-secundario",
        () => ctx.irA("frases", { fraseIdx: (indice - 1 + frases.length) % frases.length })));
      acciones.appendChild(UI.boton("Siguiente", "boton-primario",
        () => ctx.irA("frases", { fraseIdx: (indice + 1) % frases.length })));
    }

    raiz.appendChild(acciones);

    pintarHuecos();
    pintarOpciones();

    const pista = document.createElement("p");
    pista.className = "pista-ayuda";
    pista.textContent = "Arrastra (o toca) las palabras en el orden correcto";
    raiz.appendChild(pista);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-AJUSTES
     --------------------------------------------------------------------------
     Qué cambia aquí: los controles de ajustes (velocidad, origen de la voz,
     micrófono y práctica de pronunciación, sonido, probar voz).
     ======================================================================== */
  function ajustes(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-ajustes";
    raiz.innerHTML = `<h2>Ajustes</h2>`;

    const ficha = document.createElement("div");
    ficha.className = "ficha-ajustes";

    /* ======================================================================
       SECCIÓN: AJUSTE-DE-CONTENIDO  (dentro de PANTALLA-AJUSTES)
       Botón triple (Básico · Medio · Avanzado): cuántas palabras enseña la app.
       Básico es lo de siempre y viene marcado por defecto.
       Ver SECCIÓN: NIVEL-DE-CONTENIDO (js/contenido.js).
       ==================================================================== */
    const filasContenido = [];
    if (window.Contenido) {
      const notaContenido = document.createElement("p");
      notaContenido.className = "nota-ajustes";
      notaContenido.textContent = Contenido.resumen();

      const filaContenido = document.createElement("div");
      filaContenido.className = "fila-ajuste";
      const tituloContenido = document.createElement("span");
      tituloContenido.textContent = "Contenido";
      const ayudaContenido = document.createElement("span");
      ayudaContenido.className = "nota-ajustes";
      const opciones = Contenido.opciones();
      const segmentos = crearSegmentos(
        opciones.map(o => [o.id, o.nombre]), Contenido.nivel(), (id) => {
          Contenido.establecer(id);
          const op = opciones.find(o => o.id === id);
          ayudaContenido.textContent = (op && op.nota) || "";
          notaContenido.textContent = Contenido.resumen();
          UI.mostrarAviso("Contenido: " + ((op && op.nombre) || id));
          UI.anunciar(Contenido.resumen());
        });
      ayudaContenido.textContent =
        (opciones.find(o => o.id === Contenido.nivel()) || {}).nota || "";
      filaContenido.append(tituloContenido, segmentos, ayudaContenido, notaContenido);
      filasContenido.push(filaContenido);
    }

    // Velocidad de la voz
    const filaVel = document.createElement("label");
    filaVel.className = "fila-ajuste";
    filaVel.innerHTML = `<span>Velocidad de la voz</span>`;
    const rango = document.createElement("input");
    rango.type = "range"; rango.min = "0.5"; rango.max = "1.2"; rango.step = "0.05";
    rango.value = String(Voz.config.velocidad);
    const valor = document.createElement("strong");
    valor.textContent = (Voz.config.velocidad < 0.8 ? "Lenta" : Voz.config.velocidad > 1.05 ? "Rápida" : "Normal");
    rango.addEventListener("input", () => {
      const v = parseFloat(rango.value);
      Voz.configurar({ velocidad: v });
      valor.textContent = (v < 0.8 ? "Lenta" : v > 1.05 ? "Rápida" : "Normal");
    });
    rango.addEventListener("change", () => { Voz.hablar("Hola, soy tu voz"); });
    filaVel.append(rango, valor);

    // Origen de la voz: incluida (MP3) o del dispositivo (Web Speech API)
    const filaOrigen = document.createElement("label");
    filaOrigen.className = "fila-ajuste";
    filaOrigen.innerHTML = `<span>Origen de la voz</span>`;
    const selector = document.createElement("select");
    selector.className = "selector-voz";
    /* E3 (sin MP3): la vieja opción «Voz de la app (incluida)» ya no
       existe. En la app: la VOZ LOCAL (el modelo empaquetado, defecto) o la
       voz del dispositivo. En el navegador: Automática (hoy = voz del
       dispositivo; KittenTTS llegará a la web con onnxruntime-web) o la
       voz del dispositivo. SECCIÓN: VOZ-LOCAL-KITTEN. */
    /* E3-web: la «Voz local» también existe en el NAVEGADOR (si hay Worker +
       WebAssembly, Voz.soportaLocal). Es la salida para Firefox, Brave o Zen,
       que no tienen voz en español o la tienen muy robótica. */
    const origenes = Voz.tauri
      ? [["kitten", "Voz local (recomendada)"],
         ["sistema", "Voz del dispositivo"]]
      : Voz.soportaLocal
        ? [["auto", "Automática (recomendada)"],
           ["kitten", "Voz local (la de la app)"],
           ["sistema", "Voz del dispositivo"]]
        : [["auto", "Automática (recomendada)"],
           ["sistema", "Voz del dispositivo"]];
    origenes.forEach(([valor, texto]) => {
      const op = document.createElement("option");
      op.value = valor; op.textContent = texto;
      selector.appendChild(op);
    });
    const defecto = Voz.tauri ? "kitten" : "auto";
    selector.value = Voz.config.modo || defecto;
    // modo guardado que no está disponible aquí (p. ej. kitten en el navegador)
    if (!Array.from(selector.options).some(o => o.value === selector.value)) {
      selector.value = defecto;
    }
    selector.addEventListener("change", () => {
      Voz.configurar({ modo: selector.value });
      // E3-web: si se elige la voz local en la web, se empieza a cargar el
      // modelo YA (la primera vez son ~23 MB) para que la primera palabra
      // no espere.
      if (selector.value === "kitten" && !Voz.tauri && Voz.calentarKitten) {
        Voz.calentarKitten();
      }
      Voz.hablar("Hola, soy tu voz");
      UI.mostrarAviso("Voz actualizada");
    });
    filaOrigen.appendChild(selector);

    // Estado: cuántas voces tiene el dispositivo y cuántos audios trae la app
    const estadoVoz = Voz.estado();
    const estadoFila = document.createElement("p");
    estadoFila.className = "nota-ajustes";
    if (Voz.config.modo === "kitten") {
      estadoFila.textContent = Voz.tauri
        ? "Voz local: el modelo KittenTTS (incluido, unos 10 MB) sintetiza la voz " +
          "en el dispositivo: sin MP3 ni internet."
        : "Voz local en la web: el modelo KittenTTS sintetiza EN EL NAVEGADOR " +
          "(la primera vez baja ~23 MB y queda en caché). Sirve para navegadores " +
          "sin voz o muy robóticos: Firefox, Brave, Zen…";
    } else if (estadoVoz.enEscritorio) {
      estadoFila.textContent =
        "App de escritorio: se recomienda la «Voz local»; consultar la voz " +
        "del sistema puede bloquear la ventana.";
    } else {
      estadoFila.textContent = estadoVoz.vocesSistema > 0
        ? `Este dispositivo tiene ${estadoVoz.vocesSistema} voz(es) en español: ` +
          "la web usa la voz del dispositivo."
        : "Este dispositivo no tiene voces en español instaladas: prueba la " +
          "«Voz local» — funciona también en la web (E3-web).";
    }

    /* ======================================================================
       SECCIÓN: AJUSTES-DEL-MICRÓFONO  (dentro de PANTALLA-AJUSTES)
       Qué cambia aquí: activar el micrófono, exigencia, motor y descarga de
       la voz sin conexión (modelo de 34 MB).
       ==================================================================== */
    const filasMic = [];
    if (window.Mic && Mic.hayMicrofono()) {
      // SECCIÓN: BLOQUEO-EN-PRÁCTICA — apagable por si estorba
      filasMic.push(crearInterruptor(
        "Bloquear los pictogramas mientras practicas",
        Mic.config.bloquear !== false,
        (on) => {
          Mic.configurar({ bloquear: on });
          UI.mostrarAviso(on
            ? "Los pictogramas no responderán mientras el micrófono escucha"
            : "Los pictogramas responden también mientras practicas");
        }));

      filasMic.push(crearInterruptor("Botón de micrófono (practicar la pronunciación)",
        Mic.config.activado, (on) => {
          Mic.configurar({ activado: on });
          UI.mostrarAviso(on ? "Micrófono activado" : "Micrófono apagado");
        }));

      filasMic.push(crearSelector(
        "Cuán estricto al juzgar la pronunciación",
        [["facil", "Fácil (casi cualquier intento cuenta)"],
         ["normal", "Normal (recomendado)"],
         ["estricto", "Estricto (hay que decirlo casi igual)"]],
        Mic.config.umbral || "normal",
        (v) => { Mic.configurar({ umbral: v }); UI.mostrarAviso("Exigencia actualizada"); }));

      filasMic.push(crearSelector(
        "Cómo escucha",
        [["auto", "Automático (recomendado)"],
         ["navegador", "Solo el navegador"],
         ["offline", "Solo sin conexión (modelo local)"]],
        Mic.config.modo || "auto",
        (v) => { Mic.configurar({ modo: v }); UI.mostrarAviso("Modo de práctica actualizado"); }));

      // Estado y descarga del modelo sin conexión
      const cajaModelo = document.createElement("div");
      cajaModelo.className = "ficha-modelo";
      const textoModelo = document.createElement("p");
      textoModelo.className = "nota-ajustes";
      const botonDescarga = UI.boton("Descargar voz sin conexión (34 MB)", "boton-secundario", iniciarDescarga);
      cajaModelo.append(textoModelo, botonDescarga);
      filasMic.push(cajaModelo);

      (function actualizarEstadoModelo() {
        Mic.estadoModelo().then((e) => {
          const motorNav = Mic.hayNavegador()
            ? "Reconocimiento del navegador: disponible."
            : "Este navegador no reconoce voz: se usará la voz sin conexión.";
          if (e === "listo" || e === "disponible") {
            textoModelo.textContent = motorNav + " Voz sin conexión: lista. Ya se puede practicar sin internet.";
            botonDescarga.hidden = true;
          } else if (e === "descargando") {
            textoModelo.textContent = "Descargando la voz sin conexión…";
          } else {
            textoModelo.textContent = motorNav +
              " Voz sin conexión: sin descargar. Se descargará (34 MB) la primera vez que se practique, o ahora con el botón.";
            botonDescarga.hidden = false;
          }
        }).catch(() => {});
      })();

      function iniciarDescarga() {
        botonDescarga.disabled = true;
        botonDescarga.textContent = "Descargando… 0 %";
        Mic.descargarModelo((p) => {
          botonDescarga.textContent = "Descargando… " + Math.round(p * 100) + " %";
        }).then(() => {
          botonDescarga.hidden = true;
          textoModelo.textContent = "¡Voz sin conexión lista! Ya funciona sin internet.";
          UI.mostrarAviso("Voz sin conexión lista");
          UI.anunciar("Voz sin conexión lista");
        }).catch((e) => {
          botonDescarga.disabled = false;
          botonDescarga.textContent = "Reintentar la descarga (34 MB)";
          const cod = e && e.codigo;
          let texto = (window.Mic && Mic.mensajes[cod]) || "No se pudo descargar: comprueba tu conexión";
          if (!window.isSecureContext) {
            texto += " · Abre la app con HTTPS para poder guardarla";
          }
          UI.mostrarAviso(texto);
        });
      }
    } else if (window.Mic) {
      const notaMic = document.createElement("p");
      notaMic.className = "nota-ajustes";
      notaMic.textContent = window.isSecureContext
        ? "Este dispositivo no tiene micrófono: no se puede practicar la pronunciación."
        : "El micrófono está bloqueado porque la app está en HTTP (red local). " +
          "Ábrela con HTTPS o desde localhost para practicar la pronunciación.";
      filasMic.push(notaMic);
    }

    /* ======================================================================
       SECCIÓN: PUERTA-DE-ADULTO  (dentro de PANTALLA-AJUSTES)
       Dos interruptores independientes, ambos APAGADOS por defecto:
         1) Autocuidado -> «Mi cuerpo» + «Higiene» (vida diaria)
         2) Sensibles   -> «Público y privado» + «Límites y seguridad» + «Pubertad»
       Cada uno pide una pregunta de adulto para encenderse (así un niño no
       puede activarlas por accidente) y apagarlos es inmediato. Al activarlos,
       SOLO aparecen las tarjetas de ese grupo, en su sitio (al final del HOME).
       Ver SECCIÓN: DATOS-CUERPO-Y-SEGURIDAD.
       ==================================================================== */
    const filasCuerpo = [];
    if (window.Cuerpo && window.CUERPO_NIVELES) {
      filasCuerpo.push(crearFilaSeccion({
        grupo: "autocuidado",
        titulo: "Autocuidado: Mi cuerpo y Higiene",
        nota: "Partes del cuerpo y hábitos de higiene (vida diaria)."
      }));
      filasCuerpo.push(crearFilaSeccion({
        grupo: "sensibles",
        titulo: "Temas sensibles: privacidad, límites y pubertad",
        nota: "Para trabajar siempre con un adulto: privacidad, seguridad y cambios corporales."
      }));
    }

    // Interruption: voz activada
    const filaVoz = crearInterruptor("Pronunciar al tocar", Voz.config.activado, (on) => {
      Voz.configurar({ activado: on });
      if (on) Voz.hablar("Voz activada");
      else Voz.detener();
    });

    // Interruptor: campanita de acierto
    const filaCampana = crearInterruptor("Sonido al completar la frase", Voz.config.campana !== false, (on) => {
      Voz.configurar({ campana: on });
      if (on) Voz.sonidoExito();
    });

    // Botón de prueba
    const prueba = UI.boton("Probar la voz", "boton-primario", () => Voz.hablar("Hola, soy tu voz"));

    /* SECCIÓN: VIBRACION-ANDROID — nivel de vibración (Ajustes → Voz y sonido).
       Apagada / Suave / Normal / Fuerte se guarda en el dispositivo
       (`pictoamigos.vibracion`). «Probar vibración» avisa del resultado REAL
       (o del error del plugin) para poder diagnosticar en el móvil. */
    let filaVibracion = null;
    let pruebaVibracion = null;
    if (UI.vibracionDisponible()) {
      filaVibracion = document.createElement("div");
      filaVibracion.className = "fila-ajuste fila-vibracion";
      const tituloVibracion = document.createElement("span");
      tituloVibracion.textContent = "Vibración al tocar";
      const ayudaVibracion = document.createElement("span");
      ayudaVibracion.className = "nota-ajustes";
      const nombres = { off: "Apagada", suave: "Suave", normal: "Normal", fuerte: "Fuerte" };
      const pintarAyuda = () => {
        ayudaVibracion.textContent =
          "Nivel: " + nombres[UI.vibracionNivel()].toLowerCase() +
          ". Vibra al tocar los puntos de Atención y al arrastrar en Pizarra/Puzzle. " +
          "Si no lo notas, elige «Fuerte» o pulsa «Probar vibración».";
      };
      const segVibracion = crearSegmentos(
        [["off", "Apagada"], ["suave", "Suave"], ["normal", "Normal"], ["fuerte", "Fuerte"]],
        UI.vibracionNivel(),
        (nivel) => {
          UI.vibracionConfigurar(nivel);
          pintarAyuda();
          UI.mostrarAviso("Vibración: " + nombres[nivel]);
          if (nivel !== "off") UI.vibrar(50);
        });
      pintarAyuda();
      filaVibracion.append(tituloVibracion, segVibracion, ayudaVibracion);

      pruebaVibracion = UI.boton("Probar vibración", "boton-secundario", async () => {
        ayudaVibracion.textContent = "Probando vibración…";
        const resultado = await UI.probarVibracion();
        ayudaVibracion.textContent = resultado;
        UI.mostrarAviso(resultado.startsWith("Vibración nativa enviada") ||
                        resultado.startsWith("Vibración web enviada")
          ? "Vibración enviada" : resultado);
        UI.anunciar(resultado);
      });
    }

    /* ======================================================================
       SECCIÓN: BLOQUES-DE-AJUSTES  (dentro de PANTALLA-AJUSTES)
       Antes era una lista plana de filas. Ahora van agrupados en6 bloques
       con título, porque se han ido sumando ajustes (modo, densidad, dos
       secciones de adulto, micrófono…). Solo se reordenan las MISMAS filas:
       no se quita ningún ajuste.
       ==================================================================== */
    const bloque = (titulo, ayuda) => {
      const p = document.createElement("p");
      p.className = "titulo-bloque";
      p.textContent = titulo;
      if (ayuda) {
        const n = document.createElement("span");
        n.className = "nota-ajustes";
        n.textContent = ayuda;
        p.appendChild(n);
      }
      return p;
    };

    /* ---------- BLOQUE1: MODO DE USO (Alumno · Docente) ----------
       El autor: se activa AQUÍ, no en el HOME. «Docente» pide puerta de
       adulto; volver a «Alumno» es inmediato (es el modo simple). */
    let filaModo = null;
    if (window.Contenido) {
      filaModo = document.createElement("div");
      filaModo.className = "fila-ajuste";
      const etiquetaModo = document.createElement("span");
      etiquetaModo.textContent = "Modo de uso";
      const ayudaModo = document.createElement("span");
      ayudaModo.className = "nota-ajustes";

      /* pintarModo vive FUERA del callback: la pastilla hay que poder
         repintarla tanto al cambiar de modo como al cancelar la puerta. */
      let segmentosModo = null;
      const pintarModo = () => {
        const esDocente = Contenido.modo() === "docente";
        ayudaModo.textContent = esDocente
          ? "Docente: el HOME añade el filtro por Campos Formativos de la SEP."
          : "Alumno (por defecto): el HOME tal y como lo ve el niño.";
        if (segmentosModo) {
          segmentosModo.querySelectorAll(".segmento").forEach(seg =>
            seg.setAttribute("aria-pressed", String(seg.dataset.valor === Contenido.modo())));
        }
      };

      segmentosModo = crearSegmentos(
        [["alumno", "Alumno"], ["docente", "Docente"]],
        Contenido.modo(),
        (id) => {
          if (id === "docente" && Contenido.modo() !== "docente") {
            UI.puertaAdulto({
              contenedor: filaModo,
              aviso: "Puerta de adulto: el modo Docente añade opciones de planeación.",
              textoEntrar: "Activar",
              textoCancelar: "Cancelar",
              alEntrar: () => {
                Contenido.establecerModo("docente");
                /* ==========================================================
                   SECCIÓN: MODO-DOCENTE — al activarlo, se enciende SOLO lo
                   que un docente necesita, sin tener que ir a por cada
                   interruptor (lo pidió el autor):
                     · nivel de contenido «Avanzado» (buscador + más palabras)
                     · Autocuidado (Mi cuerpo + Higiene)
                     · Temas sensibles (privacidad, límites, pubertad)
                   NADA de esto se APAGA solo: si hace falta, el adulto lo
                   desactiva a mano en los mismos interruptores de abajo.
                   ========================================================== */
                const encendidos = [];
                if (Contenido.nivel() !== "avanzado" && Contenido.establecer("avanzado")) {
                  encendidos.push("nivel Avanzado");
                }
                if (window.Cuerpo) {
                  [["autocuidado", "Autocuidado"], ["sensibles", "Temas sensibles"]]
                    .forEach(([grupo, nombre]) => {
                      if (!Cuerpo.grupoActivo(grupo)) {
                        Cuerpo.activar(grupo);
                        encendidos.push(nombre);
                      }
                    });
                }
                pintarModo();
                const aviso = encendidos.length
                  ? "Modo Docente · se activó: " + encendidos.join(", ")
                  : "Modo Docente activado";
                UI.mostrarAviso(aviso);
                UI.anunciar("Modo Docente activado");
                /* Se REPINTA Ajustes en el siguiente frame: los interruptores
                   de Autocuidado/Temas sensibles y el selector de nivel
                   seguirían enseñando el estado viejo si no. (Va con setTimeout
                   para no destruir la fila mientras la puerta se cierra.) */
                setTimeout(() => {
                  if (ctx.estado.pantalla === "ajustes") ctx.irA("ajustes", {});
                }, 0);
              },
              alCancelar: pintarModo          // deshace la pastilla
            });
          } else {
            Contenido.establecerModo(id);
            pintarModo();
            UI.mostrarAviso("Modo: " + (id === "docente" ? "Docente" : "Alumno"));
            UI.anunciar("Modo " + (id === "docente" ? "Docente" : "Alumno"));
          }
        });
      pintarModo();
      filaModo.append(etiquetaModo, segmentosModo, ayudaModo);
    }

    /* ---------- BLOQUE2: CONTENIDO (nivel + tamaño de las tarjetas) ----------
       La densidad es el "1/2/3 pictogramas por fila" que pidió el autor para
       aulas con baja visión o dificultad motriz. */
    let filaDensidad = null;
    if (window.Contenido) {
      filaDensidad = crearSelector(
        "Pictogramas por fila en cada nivel",
        [["auto", "Automática (según la pantalla)"],
         ["1", "1 por fila (muy grandes)"],
         ["2", "2 por fila (grandes)"],
         ["3", "3 por fila (medianas)"]],
        Contenido.densidad(),
        (v) => {
          Contenido.establecerDensidad(v);
          UI.mostrarAviso("Tamaño de las tarjetas actualizado");
          UI.anunciar("Pictogramas por fila: " + (v === "auto" ? "automático" : v));
        });
    }

    /* ---------- el resto de filas, en su bloque ---------- */
    const botonCreditos = UI.boton("Créditos y licencias", "boton-secundario",
      () => ctx.irA("creditos"));
    botonCreditos.classList.add("boton-ancho");

    /* SECCIÓN: REPORTAR-FALLAS — enlace a la guía fijada del repositorio
       (issue #4): qué contar y un ejemplo. Visible para adultos en Ajustes y
       también en Créditos; en la app abre el navegador (plugin opener). */
    const botonFalla = document.createElement("a");
    botonFalla.className = "boton boton-secundario boton-ancho";
    botonFalla.href = FALLAS;
    botonFalla.target = "_blank";
    botonFalla.rel = "noopener";
    botonFalla.textContent = "¿Algo no funciona? Reportar una falla";

    /* SECCIÓN: ENLACE-AL-REPOSITORIO — círculo pequeño con el GATITO de
       GitHub (octocat) que abre el repositorio. Va JUNTO A LA VERSIÓN (el
       autor: no en una fila aparte). Se reutiliza .boton-icono, el mismo de
       la cabecera. El path es el SVG oficial (simpleicons), no dibujado a
       mano para no deformarlo. */
    const enlaceRepo = document.createElement("a");
    enlaceRepo.className = "boton-icono boton-repo";
    enlaceRepo.href = REPO;
    enlaceRepo.target = "_blank";
    enlaceRepo.rel = "noopener";
    enlaceRepo.setAttribute("aria-label", "Abrir el repositorio de GitHub");
    enlaceRepo.title = "Ver el código en GitHub";
    enlaceRepo.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="' + REPO_PATH + '"/></svg>';

    /* SECCIÓN: VERSIÓN — la fuente es js/data/version.js (la reescribe
       tools/picto-tools (bin preparar-dist) desde tauri.conf.json). */
    const cajaVersion = document.createElement("p");
    cajaVersion.className = "nota-ajustes version-app";
    cajaVersion.id = "version-app";
    const num = window.__VERSION__ || "";
    cajaVersion.textContent = num
      ? "PictoAmigos · versión " + num + " (beta)"
      : "PictoAmigos · versión no disponible";
    if (window.__BUILD_STAMP__) cajaVersion.title = "Compilación: " + window.__BUILD_STAMP__;

    /* ======================================================================
       SECCIÓN: ACTUALIZACIONES (dentro de PANTALLA-AJUSTES)
       Si hay una versión más nueva que la que corre, el texto de la versión
       se acompaña de un botón «Actualizar ahora»:
         · APP DE ESCRITORIO → actualización REAL (SECCIÓN: UPDATER): el
           plugin updater comprueba plugins.updater.endpoints (un latest.json
           firmado que publica la CI en la rama «actualizaciones»), baja el
           instalador, verifica la firma con la pubkey de tauri.conf, lo
           ejecuta y reinicia. La clave está en los secretos del repo
           (TAURI_SIGNING_PRIVATE_KEY + …_PASSWORD); JAMÁS en git.
           No existe en Android (tauri-plugin-updater no soporta móvil): ahí
           el botón sigue abriendo el repositorio para descargar el APK.
         · WEB → enlace al repositorio (el navegador se actualiza recargando).
         · Consulta de reserva: api.github.com/releases?per_page=5, la primera
           PUBLICADA. Ojo: NO sirve releases/latest — todos nuestros releases
           son pre-release (beta) y esa API solo devuelve los estables
           (daba 404 siempre). Los borradores no se ven sin autenticación.
         · Un fallo (sin red, sin API, CORS, límite de peticiones) no muestra
           NADA y no rompe nada. sessionStorage: una consulta por pestaña.
       La versión NO se incrementa sola: la fuente es tauri.conf.json y se
       sube a mano al publicar (ver AGENTS.md → versión y release).
         · Consulta api.github.com/releases?per_page=5 y coge la primera
           PUBLICADA. Ojo: NO sirve releases/latest — todos nuestros
           releases son pre-release (beta) y esa API solo devuelve los
           estables (daba404 siempre). Los borradores tampoco se ven sin
           autenticación → el botón aparece solo cuando algo se publica.
         · Un fallo (sin red, sin API, CORS, límite de peticiones) no
           muestra NADA y no rompe nada.
         · sessionStorage: como mucho una consulta por pestaña.
       La versión NO se incrementa sola: la fuente es tauri.conf.json y se
       sube a mano al publicar (ver AGENTS.md → versión y release).
       ==================================================================== */
    const limpiar = (v) => String(v || "").replace(/^v[^\d]*/, "");
    const masNueva = (actual, tag) => {
      const a = limpiar(actual).split(".").map(n => parseInt(n, 10) || 0);
      const b = limpiar(tag).split(".").map(n => parseInt(n, 10) || 0);
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const x = a[i] || 0, y = b[i] || 0;
        if (y > x) return true;
        if (y < x) return false;
      }
      return false;
    };

    /** Botón «Actualizar ahora». `alPulsar` = actualización real (app de
        escritorio); sin él, es un enlace al repositorio (web/Android). */
    function pintarActualizar(version, alPulsar) {
      const etiqueta = "Hay versión nueva (" + version + ") — Actualizar ahora";
      let boton;
      if (alPulsar) {
        boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton boton-primario boton-actualizar";
        boton.textContent = etiqueta;
        boton.addEventListener("click", alPulsar);
      } else {
        boton = document.createElement("a");
        boton.className = "boton boton-primario boton-actualizar";
        boton.href = REPO;                         // el repositorio (pedido del autor)
        boton.target = "_blank";
        boton.rel = "noopener";
        boton.textContent = etiqueta;
      }
      cajaVersion.insertAdjacentElement("afterend", boton);
      return boton;
    }

    /* Canal de progreso del updater. `download_and_install` exige un
       Channel; en JS puro se construye como la clase Channel de
       @tauri-apps/api: id de transformCallback + serialización
       `__CHANNEL__:<id>` (eso es lo que espera el lado Rust). */
    function canalProgreso() {
      const int = window.__TAURI_INTERNALS__;
      const id = int.transformCallback(function (crudo) {
        if (crudo && "end" in crudo) { int.unregisterCallback(id); return; }
        const msg = crudo && crudo.message;
        if (msg && msg.event === "Finished") {
          UI.mostrarAviso("Descargada. Instalando…");
        }
      });
      return {
        id: id,
        __TAURI_TO_IPC_KEY__: function () { return "__CHANNEL__:" + this.id; },
        toJSON: function () { return "__CHANNEL__:" + this.id; }
      };
    }

    /** Descarga, verifica la firma, instala y reinicia. */
    async function instalarActualizacion(meta, inv) {
      try {
        UI.mostrarAviso("Descargando la versión " + limpiar(meta.version) + "…");
        await inv("plugin:updater|download_and_install",
                  { rid: meta.rid, onEvent: canalProgreso() });
        UI.mostrarAviso("Instalada. Reiniciando…");
        await inv("plugin:process|restart");
      } catch (e) {
        UI.mostrarAviso("No se pudo actualizar: " +
          (e && e.message ? e.message : e));
        window.Diag && Diag("updater instalar: " + (e && e.message));
      }
    }

    (async () => {
      try {
        if (!num) return;
        const inv = window.__TAURI_INTERNALS__ &&
                    window.__TAURI_INTERNALS__.invoke;

        /* (A) APP DE ESCRITORIO: actualización REAL. Si el updater no está
           disponible o falla, se sigue con el enlace de GitHub de abajo. */
        if (Voz.tauri && !Voz.movil && inv) {
          try {
            const meta = await inv("plugin:updater|check", {});
            if (meta && meta.version && masNueva(num, meta.version)) {
              pintarActualizar(limpiar(meta.version),
                              () => instalarActualizacion(meta, inv));
              return;
            }
          } catch (e) {
            window.Diag && Diag("updater: " + (e && e.message));
            // reserva: el enlace de GitHub de más abajo
          }
        }

        /* (B) WEB, ANDROID y reserva en escritorio: API de GitHub → enlace */
        let tag = null;
        try { tag = JSON.parse(sessionStorage.getItem("pictoamigos.tag-visto") || "null"); }
        catch (e) { /* sin sessionStorage: se consulta otra vez */ }
        if (!tag) {
          const ctrl = new AbortController();
          const reloj = setTimeout(() => ctrl.abort(), 6000);
          const r = await fetch(
            "https://api.github.com/repos/MusiCrazyJavier/pictoamigos/releases?per_page=5",
            { signal: ctrl.signal, headers: { Accept: "application/vnd.github+json" } });
          clearTimeout(reloj);
          if (!r.ok) return;                       // sin red o límite de la API
          const lista = await r.json();
          const pub = Array.isArray(lista)
            ? lista.find(x => x && !x.draft && x.tag_name) : null;
          tag = pub ? pub.tag_name : null;          // la más nueva publicada
          try { sessionStorage.setItem("pictoamigos.tag-visto", JSON.stringify(tag)); }
          catch (e) { /* opcional */ }
        }
        if (!tag || !masNueva(num, tag)) return;
        pintarActualizar(limpiar(tag), null);      // enlace al repositorio
      } catch (e) {
        window.Diag && Diag("actualización: " + (e && e.message));
      }
    })();

    const filaVersion = document.createElement("div");
    filaVersion.className = "fila-version";
    filaVersion.append(cajaVersion, enlaceRepo);

    /* ---------- montaje ---------- */
    if (filaModo) {
      ficha.appendChild(bloque("Modo de uso"));
      ficha.appendChild(filaModo);
    }

    ficha.appendChild(bloque("Contenido",
      "Cuántas palabras enseña la app y de qué tamaño se ven."));
    ficha.append(...filasContenido);
    if (filaDensidad) ficha.appendChild(filaDensidad);

    if (filasCuerpo.length) {
      ficha.appendChild(bloque("Secciones con supervisión de adulto",
        "Se encienden con una pregunta de adulto y sus tarjetas aparecen al final del HOME."));
      ficha.append(...filasCuerpo);
    }

    ficha.appendChild(bloque("Voz y sonido"));
    ficha.append(filaVel, filaOrigen, estadoFila, filaVoz, filaCampana);
    if (filaVibracion) ficha.append(filaVibracion, pruebaVibracion);
    ficha.append(prueba);

    if (filasMic.length) {
      ficha.appendChild(bloque("Micrófono",
        "Practicar la pronunciación: escucha, compara y felicita."));
      ficha.append(...filasMic);
    }

    ficha.appendChild(bloque("Acerca de"));
    ficha.append(botonCreditos, botonFalla, filaVersion);

    raiz.appendChild(ficha);

    const nota = document.createElement("p");
    nota.className = "nota-ajustes nota-centrada";
    nota.textContent = "Los ajustes se guardan en este dispositivo.";
    raiz.appendChild(nota);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-CREDITOS
     --------------------------------------------------------------------------
     Qué cambia aquí: textos de autoría, licencias y créditos. Incluye la
     SECCIÓN: CREDITOS-DE-IA (modelos de inteligencia artificial usados).
     IMPORTANTE: la atribución de ARASAAC es OBLIGATORIA por licencia
     (CC BY-NC-SA). No borrar ni reformular la cita de pictogramas.
     ======================================================================== */
  function creditos(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-creditos";
    raiz.innerHTML = `
      <h2>Créditos y licencias</h2>

      <div class="ficha-credito">
        <h3>¿Encontró una falla?</h3>
        <p>Cuéntenos <strong>qué pasó</strong>, <strong>en qué pantalla</strong> y
        <strong>cómo llegó ahí</strong>. No hace falta saber de tecnología y
        <strong>no escriba datos personales del niño</strong>.</p>
        <p class="nota-ajustes">Ejemplo: «En el Abecedario, al tocar la C se oía
        “tra ce” en vez de “ce”; versión 0.3.27, teléfono Android, voz de la app».</p>
        <ul class="enlaces">
          <li><a href="${FALLAS}" target="_blank" rel="noopener">Cómo reportar una falla (con ejemplo y formulario)</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Autoría</h3>
        <p class="autor">Francisco Javier Fuentes Rodriguez</p>
        <p class="nota-ajustes">Autor de PictoAmigos: diseño, desarrollo y contenido.</p>
        <ul class="enlaces">
          <li><a href="https://github.com/MusiCrazyJavier/pictoamigos"
                 target="_blank" rel="noopener">Repositorio del proyecto en GitHub</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Licencia de la app</h3>
        <p><strong>PictoAmigos — software libre gratuito.</strong>
        Licencia del código: <strong>GNU GPL-3.0 o superior</strong> (texto completo en el
        fichero <code>LICENSE</code>, incluido en la app y en el repositorio).</p>
        <p class="nota-ajustes">Los pictogramas ARASAAC mantienen su licencia
        <strong>CC BY-NC-SA</strong> (uso no comercial + atribución), por lo que la app
        completa no puede usarse con fines comerciales.</p>
        <ul class="enlaces">
          <li><a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener">GNU GPL-3.0</a></li>
          <li><a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0 (pictogramas)</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Pictogramas — ARASAAC</h3>
        <p>Los símbolos pictográficos de ARASAAC utilizados son propiedad del Gobierno de Aragón
        y han sido creados por <strong>Sergio Palao</strong> para
        <strong>ARASAAC</strong> (arasaac.org), que los distribuye bajo licencia
        <strong>Creative Commons BY-NC-SA</strong>.</p>
        <p class="cita">Autor pictogramas: Sergio Palao · Origen: ARASAAC (arasaac.org) ·
        Licencia: CC (BY-NC-SA) · Propiedad: Gobierno de Aragón (España)</p>
        <ul class="enlaces">
          <li><a href="https://arasaac.org" target="_blank" rel="noopener">arasaac.org</a></li>
          <li><a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">Licencia CC BY-NC-SA 4.0</a></li>
        </ul>
        <p class="nota-ajustes"><strong>No son de ARASAAC</strong> (son propios del proyecto,
        GPL-3.0): los 5 pictogramas generados con IA (frijoles, agua de sabor, Día de Muertos,
        colación y tianguis; ids reservados 990001–990005), los dibujos de contar con los dedos
        (1–10) y el picto ABC de la tarjeta Abecedario (990010).</p>
        <p class="nota-ajustes">Uso no comercial. Cualquier material derivado de ARASAAC debe
        compartirse con la misma licencia y citando la fuente.</p>
      </div>

      <div class="ficha-credito">
        <h3>Voz de la app — Kitten TTS 2</h3>
        <p>La voz se sintetiza <strong>en el dispositivo</strong> con
        <strong>Kitten TTS 2 Nano int4 · voz Sofia</strong> — pesos <em>Apache-2.0</em>
        (© Kitten ML), incluidos en el instalador (~9,4 MB). Los fonemas
        (español de México, es-419) se precalcularon al compilar con
        <strong>espeak-ng</strong> (GPL-3.0): espeak-ng <strong>no se distribuye</strong>
        con la app.</p>
        <p class="nota-ajustes">En la web se usa la voz del dispositivo por defecto; si no
        hay voz en español o se elige «Voz local», el mismo modelo se ejecuta en el
        navegador con <strong>ONNX Runtime Web</strong>. Históricamente la voz venía en MP3
        generados con <strong>Piper TTS</strong> (es_MX-claude-high, <em>apache-2.0</em>):
        se retiraron en la Fase E3 y ya no se usan.</p>
        <ul class="enlaces">
          <li><a href="https://huggingface.co/KittenML/kitten-tts-2-nano" target="_blank" rel="noopener">Kitten TTS 2 (Kitten ML)</a></li>
          <li><a href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noopener">Licencia Apache-2.0</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Reconocimiento de voz — Vosk</h3>
        <p>La práctica de pronunciación usa <strong>Vosk</strong> con el modelo
        <strong>vosk-model-small-es-0.3</strong> y <strong>Kaldi</strong> · <em>Apache-2.0</em>.
        En la web se ejecuta con <strong>Vosk-Browser</strong> (Apache-2.0, Ciaran O'Reilly;
        bindings WASM originales de Denis Treskunov); en la app el modelo va incluido.</p>
        <ul class="enlaces">
          <li><a href="https://alphacephei.com/vosk/" target="_blank" rel="noopener">Vosk (Alpha Cephei)</a></li>
          <li><a href="https://github.com/ccoreilly/vosk-browser" target="_blank" rel="noopener">Vosk-Browser</a></li>
          <li><a href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noopener">Licencia Apache-2.0</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Imágenes generadas con IA — Stable Diffusion XL</h3>
        <p><strong>Stable Diffusion XL base 1.0</strong> (Stability AI) generó las
        <strong>12 escenas</strong> de «Formar Frases» y <strong>5 pictogramas propios</strong>
        (frijoles, agua de sabor, Día de Muertos, colación y tianguis; ids 990001–990005),
        con <strong>ComfyUI</strong>. La licencia <em>CreativeML Open RAIL++-M</em>
        <strong>no reclama derechos sobre las salidas</strong>, así que las imágenes se
        distribuyen con la app (GPL-3.0). El modelo (6,9 GB) no se distribuye.</p>
        <p class="nota-ajustes">El pictograma del <em>Día de Muertos</em> se generó con una
        referencia inspirada en <em>La Catrina</em> de José Guadalupe Posada (dominio público,
        Wikimedia Commons).</p>
        <ul class="enlaces">
          <li><a href="https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0" target="_blank" rel="noopener">Stable Diffusion XL base 1.0</a></li>
          <li><a href="https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/blob/main/LICENSE.md" target="_blank" rel="noopener">CreativeML Open RAIL++-M</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Programas y bibliotecas de la app</h3>
        <ul class="lista-credito">
          <li><strong>ONNX Runtime</strong> (Microsoft, MIT) — ejecuta los modelos de voz en la app (Rust) y en la web (ONNX Runtime Web).</li>
          <li><strong>Tauri 2</strong> y sus plugins (opener, dialog, fs, updater) — MIT / Apache-2.0 — empaquetan la app de escritorio y Android.</li>
          <li><strong>jsPDF 2.5.2</strong> (MIT) — exportar las hojas de pictogramas en PDF.</li>
          <li><strong>espeak-ng</strong> (GPL-3.0) — solo al compilar los fonemas; no se distribuye.</li>
          <li><strong>ARASAAC</strong> — pictogramas y catálogo (arasaac.org); las imágenes y los datos van incluidos en la app (no se consulta su API al usarla).</li>
        </ul>
        <p class="nota-ajustes">Herramientas de creación (no van en la app): Rust, WebAssembly
        (wasm-bindgen), Python, ComfyUI, Pillow, la API pública de ARASAAC (solo al generar el
        catálogo), ffmpeg/LAME (histórico: solo para los MP3 antiguos de Piper) y GitHub Actions.</p>
        <ul class="enlaces">
          <li><a href="https://onnxruntime.ai" target="_blank" rel="noopener">ONNX Runtime (MIT)</a></li>
          <li><a href="https://tauri.app" target="_blank" rel="noopener">Tauri (MIT / Apache-2.0)</a></li>
          <li><a href="https://github.com/parallax/jsPDF" target="_blank" rel="noopener">jsPDF (MIT)</a></li>
        </ul>
      </div>

      <div class="ficha-credito">
        <h3>Agradecimientos</h3>
        <p>Gracias a <strong>@auroraelizondo760827</strong>
        (<a href="https://github.com/auroraelizondo760827" target="_blank" rel="noopener">GitHub</a>)
        por probar las versiones, reportar fallas y enviar sugerencias que han ayudado a
        mejorar PictoAmigos.</p>
      </div>
    `;
    return raiz;
  }

  /* ======================================================================
     SECCIÓN: PUERTA-DE-ADULTO — fila de Ajustes con interruptor + pregunta.
     Devuelve la fila lista para añadir a la ficha de Ajustes.
     ==================================================================== */
  function crearFilaSeccion({ grupo, titulo, nota }) {
    const fila = document.createElement("div");
    fila.className = "fila-ajuste";

    const conmutador = document.createElement("label");
    conmutador.className = "fila-interruptor";
    const etiqueta = document.createElement("span");
    etiqueta.textContent = titulo;
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    const pista = document.createElement("span");
    pista.className = "interruptor";
    conmutador.append(etiqueta, casilla, pista);

    const detalle = document.createElement("p");
    detalle.className = "nota-ajustes";

    const pintar = () => {
      const activo = window.Cuerpo && Cuerpo.grupoActivo(grupo);
      casilla.checked = !!activo;
      detalle.textContent = activo
        ? "Activado: sus tarjetas aparecen al final del HOME."
        : "Desactivado (por defecto). " + nota;
    };
    pintar();

    function abrirPuerta() {
      /* El panel vive en UI.puertaAdulto (js/ui.js): antes había dos copias
         dentro de Ajustes y una en Imprimir Pictos. */
      UI.puertaAdulto({
        contenedor: fila,
        aviso: "Puerta de adulto: confirma antes de mostrar el contenido.",
        textoEntrar: "Activar",
        textoCancelar: "Cancelar",
        alEntrar: () => {
          window.Cuerpo.activar(grupo);
          pintar();
          UI.mostrarAviso("Activado: sus tarjetas aparecen en el HOME.");
          UI.anunciar(titulo + " activado");
        },
        alCancelar: pintar
      });
    }

    casilla.addEventListener("change", () => {
      if (casilla.checked) {
        casilla.checked = false;      // todavía NO activado: falta la puerta
        abrirPuerta();
      } else {
        window.Cuerpo.desactivar(grupo);
        pintar();
        UI.mostrarAviso("Sección desactivada");
        UI.anunciar(titulo + " desactivada");
      }
    });

    fila.append(conmutador, detalle);
    return fila;
  }

  /** Botón triple: una pastilla dividida en tres opciones (la que está activa se
   *  resalta). Así se ve de un golpe CUÁL está elegido, a diferencia de un desplegable. */
  function crearSegmentos(opciones, valorActual, onChange) {
    const grupo = document.createElement("div");
    grupo.className = "segmentos";
    grupo.setAttribute("role", "group");
    opciones.forEach(([valor, texto]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "segmento";
      b.textContent = texto;
      b.dataset.valor = valor;
      b.setAttribute("aria-pressed", String(valor === valorActual));
      b.addEventListener("click", () => {
        grupo.querySelectorAll(".segmento").forEach(s =>
          s.setAttribute("aria-pressed", String(s.dataset.valor === valor)));
        onChange(valor);
      });
      grupo.appendChild(b);
    });
    return grupo;
  }

  /** Fila con un desplegable (selector) de opciones. */
  function crearSelector(texto, opciones, valorActual, onChange) {
    const fila = document.createElement("label");
    fila.className = "fila-ajuste";
    const titulo = document.createElement("span");
    titulo.textContent = texto;
    const sel = document.createElement("select");
    sel.className = "selector-voz";
    opciones.forEach(([valor, etiqueta]) => {
      const op = document.createElement("option");
      op.value = valor;
      op.textContent = etiqueta;
      sel.appendChild(op);
    });
    sel.value = valorActual;
    sel.addEventListener("change", () => onChange(sel.value));
    fila.append(titulo, sel);
    return fila;
  }

  function crearInterruptor(texto, activado, onChange) {
    const fila = document.createElement("label");
    fila.className = "fila-ajuste fila-interruptor";
    const span = document.createElement("span");
    span.textContent = texto;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!activado;
    const pista = document.createElement("span");
    pista.className = "interruptor";
    input.addEventListener("change", () => onChange(input.checked));
    fila.append(span, input, pista);
    return fila;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-PIZARRA  (pantalla «pizarra»)
     --------------------------------------------------------------------------
     Qué cambia aquí: el niño crea SUS PROPIAS FRASES.
       - Cuadrícula de huecos (como Formar Frases) + un recuadro «+» que añade
         más huecos (hasta MAX_HUECOS).
       - Carrusel de pictogramas abajo, ordenado como la ESCRITURA PREDICTIVA:
         al colocar una palabra, las que suelen venir después aparecen primero
         (SECCIÓN: DATOS-PREDICTIVO + los bigramas de DATOS-FRASES).
       - Botón VERDE de reproducir debajo de los huecos.
       - Los pictos colocados vuelven al carrusel con la ✕ o arrastrándolos
         fuera del recuadro.
       - Se guarda en localStorage: SOLO en el dispositivo. La versión web no
         envía nada a ningún sitio (promesa de no recolección de datos).
       - Botón «Limpiar» en la esquina de la cabecera.
     ======================================================================== */
  const CLAVE_PIZARRA = "pictoamigos.pizarra";
  /** Repositorio de Git del proyecto (Ajustes y Créditos). */
  const REPO = "https://github.com/MusiCrazyJavier/pictoamigos";
  /** Guía fijada para reportar fallas (issue #4 del repo; ver README/AGENTS). */
  const FALLAS = REPO + "/issues/4";
  /** Path SVG oficial del gatito de GitHub (octocat). */
  const REPO_PATH = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
  const MAX_HUECOS = 10;
  const MIN_HUECOS = 4;
  const CARRUSEL_TOPE = 300;

  function huecosGuardados() {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_PIZARRA) || "null");
      if (g && Array.isArray(g.huecos)) {
        const limpio = g.huecos.slice(0, MAX_HUECOS)
          .map(p => (typeof p === "string" && p) ? p : null);
        while (limpio.length < MIN_HUECOS) limpio.push(null);
        return limpio;
      }
    } catch (e) { /* datos corruptos: se empieza de cero */ }
    return [null, null, null, null];
  }

  function guardarHuecos(huecos) {
    // Solo en el dispositivo: no hay red de por medio.
    try { localStorage.setItem(CLAVE_PIZARRA, JSON.stringify({ huecos })); } catch (e) {}
  }

  /** Palabras que suelen venir DESPUÉS de la última colocada. */
  function predecir(huecos) {
    const ultima = [...huecos].reverse().find(p => p);
    // Pizarra vacía (nueva o limpiada): primero con qué suele empezar una
    // conversación, no lo alfabético.
    if (!ultima) return window.PREDICTIVO_INICIOS || [];
    const clave = String(ultima).toLowerCase();
    const salida = [];
    const tabla = (window.PREDICTIVO || {})[clave];
    if (tabla) salida.push(...tabla);
    (window.FRASES || []).forEach(f => {
      const t = (f.palabras || []).map(p => String(p.t || "").toLowerCase());
      for (let i = 0; i < t.length - 1; i++) {
        if (t[i] === clave) salida.push(f.palabras[i + 1].t);
      }
    });
    return [...new Set(salida)];
  }

  function pizarra(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-pizarra";

    let huecos = huecosGuardados();
    let filtro = "";

    /* ---------- SIN cabecera interna ----------
       La barra de la app ya dice «Pizarra» (el autor: con la del título es
       suficiente), así que no se repite dentro del cuerpo. Y «Limpiar» baja
       a la fila de la búsqueda (el botón va junto a la lupa). */
    /* Búsqueda ARRIBA: si va abajo, en móvil el teclado la tapa a ella y al
       carrusel mientras el niño escribe. Va en la MISMA FILA que «Limpiar»,
       con5-8 px de separación. */
    const filaBusqueda = document.createElement("div");
    filaBusqueda.className = "fila-busqueda";

    const cajaBusqueda = document.createElement("input");
    cajaBusqueda.type = "search";
    cajaBusqueda.className = "caja-busqueda";
    cajaBusqueda.placeholder = "Buscar pictograma…";
    cajaBusqueda.setAttribute("aria-label", "Buscar pictograma en el carrusel");
    cajaBusqueda.autocomplete = "off";
    cajaBusqueda.value = filtro;
    cajaBusqueda.addEventListener("input", () => {
      filtro = cajaBusqueda.value;
      pintarCarrusel();
    });

    const botonLimpiar = UI.boton("Limpiar", "boton-secundario", () => {
      huecos = [null, null, null, null];
      guardarHuecos(huecos);
      pintarTodo();
      Voz.detener();
      UI.anunciar("Pizarra limpia");
    });
    botonLimpiar.classList.add("boton-limpiar");

    filaBusqueda.append(cajaBusqueda, botonLimpiar);
    raiz.appendChild(filaBusqueda);

    /* ---------- cuadrícula de huecos + «+» ---------- */
    const cuadricula = document.createElement("div");
    cuadricula.className = "cuadricula-pizarra";
    raiz.appendChild(cuadricula);

    /* ---------- botón verde de reproducir ---------- */
    const botonPlay = document.createElement("button");
    botonPlay.type = "button";
    botonPlay.className = "play-verde";
    botonPlay.setAttribute("aria-label", "Escuchar la frase de la pizarra");
    botonPlay.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M8 5.4v13.2L19 12z" fill="currentColor"/></svg>';
    const textoPlay = document.createElement("span");
    textoPlay.textContent = "Escuchar";
    botonPlay.appendChild(textoPlay);
    botonPlay.addEventListener("click", () => {
      const palabras = huecos.filter(Boolean);
      if (!palabras.length) {
        if (UI.mostrarAviso) UI.mostrarAviso("Todavía no has puesto ningún pictograma");
        return;
      }
      // PALABRA A PALABRA: la frase entera no tiene MP3 y la voz del
      // sistema puede no estar disponible (Chrome sin voces) -> silencio.
      Voz.hablarSecuencia(palabras);
      UI.anunciar("Frase: " + palabras.join(" "));
    });
    raiz.appendChild(botonPlay);

    /* ---------- carrusel de pictos (abajo) ---------- */
    const zonaCarrusel = document.createElement("div");
    zonaCarrusel.className = "zona-carrusel";


    const carrusel = document.createElement("div");
    carrusel.className = "carrusel-pictos";
    carrusel.setAttribute("aria-label", "Pictogramas disponibles");

    /* Flechas: como las tarjetas tienen touch-action:none (para poder
       arrastrarlas), el carrusel no se puede deslizar con el dedo. */
    const filaCarrusel = document.createElement("div");
    filaCarrusel.className = "fila-carrusel";
    const flechaIzq = document.createElement("button");
    flechaIzq.type = "button";
    flechaIzq.className = "flecha-carrusel";
    flechaIzq.textContent = "‹";
    flechaIzq.setAttribute("aria-label", "Pictogramas anteriores");
    const flechaDer = document.createElement("button");
    flechaDer.type = "button";
    flechaDer.className = "flecha-carrusel";
    flechaDer.textContent = "›";
    flechaDer.setAttribute("aria-label", "Pictogramas siguientes");
    /* Un paso = UNA tarjeta (su ancho + el hueco). Antes eran340 px fijos y
       en móvil (tarjeta118 +10 =128) saltaba dos y media: la tercera nunca
       llegaba a verse. Así el paso siempre encaja con lo que se ve. */
    function pasoCarrusel() {
      const tarj = carrusel.querySelector(".tarjeta-pictograma");
      if (!tarj) return 340;
      const hueco = parseFloat(getComputedStyle(carrusel).columnGap) || 10;
      return Math.round(tarj.getBoundingClientRect().width + hueco);
    }
    /* Salto EXACTO (sin animación): con «smooth» el scroll-snap interrumpía
       la animación y la flecha avanzaba20-30 px en vez de una tarjeta. */
    const desplazar = (veces) => {
      const max = carrusel.scrollWidth - carrusel.clientWidth;
      const destino = Math.max(0, Math.min(max, carrusel.scrollLeft + pasoCarrusel() * veces));
      carrusel.scrollTo({ left: destino, behavior: "auto" });
    };
    flechaIzq.addEventListener("click", () => desplazar(-1));
    flechaDer.addEventListener("click", () => desplazar(1));
    filaCarrusel.append(flechaIzq, carrusel, flechaDer);

    zonaCarrusel.appendChild(filaCarrusel);
    raiz.appendChild(zonaCarrusel);

    /* ================= PINTADO ================= */
    function pintarHuecos() {
      cuadricula.innerHTML = "";
      huecos.forEach((palabra, i) => {
        const hueco = document.createElement("div");
        hueco.className = "hueco-pizarra" + (palabra ? " lleno" : "");
        hueco.dataset.pos = i;
        if (palabra) {
          hueco.appendChild(UI.imagenPicto(Contenido.idDe(palabra), palabra, 300));
          const etiqueta = document.createElement("span");
          etiqueta.className = "etiqueta";
          etiqueta.textContent = palabra;
          hueco.appendChild(etiqueta);

          const quitar = document.createElement("button");
          quitar.type = "button";
          quitar.className = "quitar-picto";
          quitar.setAttribute("aria-label", "Devolver " + palabra + " al carrusel");
          quitar.textContent = "✕";
          quitar.addEventListener("click", (ev) => {
            ev.stopPropagation();
            devolver(i);
          });
          hueco.appendChild(quitar);

          hueco.addEventListener("click", () => {
            if (Date.now() < ignorarClicHasta) return;
            Voz.hablar(palabra);        // tocar lo colocado repite la palabra
          });
          montarArrastre(hueco, { tipo: "hueco", pos: i });
        } else {
          hueco.classList.add("vacio");
          hueco.textContent = String(i + 1);
        }
        cuadricula.appendChild(hueco);
      });

      const mas = document.createElement("button");
      mas.type = "button";
      mas.className = "hueco-pizarra anadir-hueco";
      mas.disabled = huecos.length >= MAX_HUECOS;
      mas.setAttribute("aria-label", "Añadir otro recuadro");
      mas.textContent = "+";
      mas.addEventListener("click", () => {
        if (huecos.length >= MAX_HUECOS) {
          if (UI.mostrarAviso) UI.mostrarAviso("Ya hay " + MAX_HUECOS + " recuadros");
          return;
        }
        huecos.push(null);
        guardarHuecos(huecos);
        pintarHuecos();
        UI.anunciar("Recuadro añadido");
      });
      cuadricula.appendChild(mas);
    }

    /** Palabras del carrusel, con las predichas primero. */
    function palabrasCarrusel() {
      const vocab = (Contenido.vocabulario && Contenido.vocabulario()) || [];
      const todas = vocab.map(par => par[1]);
      if (filtro) {
        return (Contenido.buscar(filtro, 60) || []).map(x => x.palabra);
      }
      const setTodas = new Set(todas.map(p => p.toLowerCase()));
      const orden = [];
      predecir(huecos).forEach(p => {
        const l = String(p).toLowerCase();
        if (setTodas.has(l) && !orden.some(o => o.toLowerCase() === l)) orden.push(p);
      });
      todas.slice(0, CARRUSEL_TOPE).forEach(p => {
        if (!orden.some(o => o.toLowerCase() === p.toLowerCase())) orden.push(p);
      });
      return orden;
    }

    function pintarCarrusel() {
      carrusel.innerHTML = "";
      const usadas = new Set(huecos.filter(Boolean).map(p => p.toLowerCase()));
      let n = 0;
      palabrasCarrusel().forEach(palabra => {
        if (usadas.has(String(palabra).toLowerCase())) return;  // ya está arriba
        const tarjeta = UI.tarjetaPictograma({
          palabra,
          pictoId: Contenido.idDe(palabra),
          onClic: () => {
            if (Date.now() < ignorarClicHasta) return;
            anadir(palabra);
          }
        });
        montarArrastre(tarjeta, { tipo: "carrusel", palabra });
        carrusel.appendChild(tarjeta);
        n++;
      });
      if (!n) {
        const vacio = document.createElement("p");
        vacio.className = "nota-ajustes";
        vacio.textContent = filtro
          ? "No hay pictogramas que empiecen por «" + filtro + "»."
          : "No hay pictogramas disponibles.";
        carrusel.appendChild(vacio);
      }
      // Al reordenar por predicción se vuelve al inicio: si no, el carrusel
      // se queda donde estaba y las predichas no se ven.
      carrusel.scrollLeft = 0;
    }

    function pintarTodo() { pintarHuecos(); pintarCarrusel(); }

    /* ================= ACCIONES ================= */
    function anadir(palabra) {
      const i = huecos.findIndex(h => !h);
      if (i < 0) {
        if (UI.mostrarAviso) UI.mostrarAviso("Pulsa «+» para añadir otro recuadro");
        return;
      }
      huecos[i] = palabra;
      guardarHuecos(huecos);
      Voz.hablar(palabra);              // siempre suena al colocar
      UI.anunciar(palabra);
      limpiarBusqueda();                // y salen las predicciones
      pintarTodo();
    }

    function devolver(i) {
      const p = huecos[i];
      if (!p) return;
      huecos[i] = null;
      guardarHuecos(huecos);
      UI.anunciar("Devuelto al carrusel: " + p);
      pintarTodo();
    }

    /* ================= ARRASTRAR + DESLIZAR EL CARRUSEL =================
       Carrusel -> hueco · hueco -> otro hueco (mover) · hueco -> fuera (vuelve)
       REGLAS DEL GESTO (petición del autor):
         · DESLIZAR EL DEDO EN HORIZONTAL sobre el carrusel lo desplaza (ya no
           hay que usar solo las flechas).
         · Para ARRASTRAR un picto NO vale cogerlo al vuelo: hay que MANTENER
           PULSADO ~0,5 s sin mover mucho el dedo, o hacer un DESLIZAMIENTO
           CLARO HACIA ARRIBA (con su umbral). Así no se coge un picto sin
           querer al intentar deslizar el carrusel. */
    let arrastre = null;
    let ignorarClicHasta = 0;
    const LARGO_PULSACION = 500;    // ms con el dedo quieto para coger el picto
    const TOLERA_MOVIMIENTO = 10;   // px que puede temblar el dedo sin cancelar la pulsación
    const UMBRAL_ARRIBA = 28;       // px hacia arriba para arrastrar deslizando

    function montarArrastre(el, origen) {
      function activarArrastre(a, x, y) {
        if (a.modo !== "nada") return;
        clearTimeout(a.temporizador);
        a.modo = "arrastrar";
        a.activo = true;
        a.fantasma = el.cloneNode(true);
        const r = el.getBoundingClientRect();
        a.fantasma.classList.add("fantasma-arrastr");
        // el clon no debe arrastrar la ✕ dentro
        const eqClon = a.fantasma.querySelector(".quitar-picto");
        if (eqClon) eqClon.remove();
        a.fantasma.style.width = r.width + "px";
        a.fantasma.style.height = r.height + "px";
        a.dx = a.x0 - r.left;
        a.dy = a.y0 - r.top;
        document.body.appendChild(a.fantasma);
        el.classList.add("arrastrando");
        a.fantasma.style.transform =
          `translate(${Math.round(x - a.dx)}px, ${Math.round(y - a.dy)}px)`;
        resaltar(x, y);
        // aviso suave de que se ha cogido el picto (nativo en Android)
        UI.vibrar(22);
      }

      el.addEventListener("pointerdown", (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        // Si el toque empieza sobre la ✕, NO es un arrastre: es QUITAR el
        // picto. En el móvil un toque con un poquito de movimiento supera el
        // umbral de8 px, se activa el arrastre y el click posterior se
        // descarta (ignorarClicHasta) -> si no se resolviera aquí, la ✕ no
        // haría nada.
        const enQuitar = !!(ev.target && ev.target.closest &&
                            ev.target.closest(".quitar-picto"));
        const a = { origen, el, id: ev.pointerId,
                    x0: ev.clientX, y0: ev.clientY,
                    activo: false, modo: "nada", fantasma: null,
                    esQuitar: enQuitar, temporizador: null,
                    scroll0: carrusel.scrollLeft };
        arrastre = a;
        try { el.setPointerCapture(ev.pointerId); } catch (e) {}
        if (!enQuitar) {
          a.temporizador = setTimeout(() => {
            if (arrastre === a && a.modo === "nada") activarArrastre(a, a.x0, a.y0);
          }, LARGO_PULSACION);
        }
      });

      el.addEventListener("pointermove", (ev) => {
        if (!arrastre || arrastre.id !== ev.pointerId) return;
        const a = arrastre;
        if (a.esQuitar) return;                 // es quitar, no arrastrar
        if (a.modo === "nada") {
          const dx = ev.clientX - a.x0, dy = ev.clientY - a.y0;
          const dist = Math.hypot(dx, dy);
          if (dist < TOLERA_MOVIMIENTO) return;
          if (dy <= -UMBRAL_ARRIBA && Math.abs(dy) > Math.abs(dx)) {
            activarArrastre(a, ev.clientX, ev.clientY);       // deslizar arriba
          } else if (origen.tipo === "carrusel" && Math.abs(dx) > Math.abs(dy)) {
            clearTimeout(a.temporizador);
            a.modo = "scroll";                               // deslizar carrusel
          } else {
            // movimiento que no es ni arrastre ni scroll: se espera un poco;
            // si se mueve de más se cancela la pulsación larga
            if (dist > TOLERA_MOVIMIENTO * 4) clearTimeout(a.temporizador);
            return;
          }
        }
        if (a.modo === "scroll") {
          carrusel.scrollLeft = a.scroll0 - (ev.clientX - a.x0);
          return;
        }
        if (a.modo === "arrastrar") {
          a.fantasma.style.transform =
            `translate(${Math.round(ev.clientX - a.dx)}px,` +
            ` ${Math.round(ev.clientY - a.dy)}px)`;
          resaltar(ev.clientX, ev.clientY);
        }
      });

      const terminar = (ev, cancelado) => {
        if (!arrastre || arrastre.id !== ev.pointerId) return;
        const a = arrastre;
        arrastre = null;
        clearTimeout(a.temporizador);
        try { el.releasePointerCapture(ev.pointerId); } catch (e) {}
        if (a.esQuitar) {                         // toque sobre la ✕
          ignorarClicHasta = Date.now() + 500;    // su click no debe repetir la voz
          if (a.origen.tipo === "hueco") devolver(a.origen.pos);
          return;
        }
        if (a.modo === "scroll") {                // deslizó el carrusel: sin clic
          ignorarClicHasta = Date.now() + 350;
          return;
        }
        if (!a.activo) return;                    // fue un toque: lo gestiona el clic
        ignorarClicHasta = Date.now() + 500;
        limpiarResaltado();

        const destino = cancelado ? null : huecoBajo(ev.clientX, ev.clientY);
        const soltar = () => { if (a.fantasma) a.fantasma.remove();
                               a.el.classList.remove("arrastrando"); };

        if (a.origen.tipo === "carrusel") {
          if (destino) {
            const pos = Number(destino.dataset.pos);
            soltar();
            if (!huecos[pos]) anadirEn(a.origen.palabra, pos);
            else { a.el.classList.remove("arrastrando"); pintarHuecos(); }
          } else { soltar(); a.el.classList.remove("arrastrando"); }
          return;
        }

        // viene de un hueco
        if (!destino) { soltar(); devolver(a.origen.pos); return; }
        const pos = Number(destino.dataset.pos);
        if (pos === a.origen.pos) { soltar(); a.el.classList.remove("arrastrando"); return; }
        if (huecos[pos]) {                          // ocupado: no se mueve
          soltar(); a.el.classList.remove("arrastrando");
          destino.classList.remove("error");
          void destino.offsetWidth;
          destino.classList.add("error");
          return;
        }
        huecos[pos] = huecos[a.origen.pos];
        huecos[a.origen.pos] = null;
        guardarHuecos(huecos);
        soltar();
        pintarTodo();
      };

      el.addEventListener("pointerup", terminar);
      el.addEventListener("pointercancel", (ev) => terminar(ev, true));
    }

    function anadirEn(palabra, pos) {
      huecos[pos] = palabra;
      guardarHuecos(huecos);
      Voz.hablar(palabra);
      UI.anunciar(palabra);
      limpiarBusqueda();
      pintarTodo();
    }

    /** Al colocar una palabra se quita el filtro: así el carrusel pasa a
        enseñar las PREDICCIONES de la siguiente (escritura predictiva). */
    function limpiarBusqueda() {
      if (!filtro) return;
      filtro = "";
      cajaBusqueda.value = "";
    }

    function huecoBajo(x, y) {
      const el = document.elementFromPoint(x, y);
      const h = el && el.closest ? el.closest(".hueco-pizarra") : null;
      return h && !h.classList.contains("anadir-hueco") ? h : null;
    }

    let resaltado = null;
    function resaltar(x, y) {
      const h = huecoBajo(x, y);
      if (h === resaltado) return;
      limpiarResaltado();
      resaltado = h;
      if (h && !h.classList.contains("lleno")) h.classList.add("sobre");
    }
    function limpiarResaltado() {
      if (resaltado) resaltado.classList.remove("sobre");
      resaltado = null;
    }

    pintarTodo();

    const pista = document.createElement("p");
    pista.className = "pista-ayuda";
    pista.textContent = "Arrastra (o toca) los pictogramas · pulsa «+» para más recuadros";
    raiz.appendChild(pista);

    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-IMPRIMIR  (pantalla «imprimir»)
     --------------------------------------------------------------------------
     Qué hace: el adulto elige el tipo de hoja (2×3, 3×4 o 4×6), busca pictos en
     una ventana flotante, los marca con ✅ y los imprime en una hoja CARTA con
     la cita de ARASAAC AL PIE (obligatoria por la licencia CC BY-NC-SA:
     arasaac.org/terms-of-use permite imprimir y compartir sin ánimo de lucro
     siempre que se cite autor, origen y licencia).

     Reglas del autor:
     - Puerta de adulto SIEMPRE, en cualquier nivel de contenido.
     - Cabecera con4 botones: los3 tipos + la lupa de buscar.
     - Al elegir un tipo se dibuja la cuadrícula vacía debajo.
     - La lupa abre una ventana flotante; tocar un picto alterna ✅ y otra vez.
     - Contador «N de M» en una esquina de esa ventana.
     - Cambiar la búsqueda NO pierde lo ya elegido (sigue ✅ al volver a verlo).
     - Si la hoja está llena y se elige otro, ese picto VIBRA con rebote y se
       pone rojizo mientras vibra.
     - «Aceptar» SIEMPRE habilitado, aunque no se llene la hoja.
     - Al aceptar se vuelve a esta pantalla con la cuadrícula rellena y el
       botón «Imprimir ahora» abajo.
     - SECCIÓN: IMPRIMIR-AGENDAS — si llega `agendaId` (desde el botón
       «Imprimir» de una agenda) sus pasos se precargan EN ORDEN con el
       tipo 3×4; el estado se limpia al leerlo.
     ========================================================================== */
  function imprimir(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-imprimir";

    /* Carta (hoja de máquina, México): 215,9 × 279,4 mm. La celda se elige
       cuadrada-ish porque los pictos de ARASAAC son cuadrados:3×4 da celdas
       de 65×65 mm, el punto medio que recomienda ARASAAC (≥5 cm). */
    /* `alto` = alto de la hoja EN MILÍMETROS al imprimir. Los3 tipos usan
      250 mm: la página útil son259,4 mm y la cita ocupa el pie. Así no
       sobra blanco fuera y el que sobra queda como margen DENTRO de cada
       celda (padding del CSS). Se mantiene por tipo por si hay que
       ajustarlo sin tocar el CSS. */
    const TIPOS = [
      { id: "2x3", etiqueta: "2 × 3", cols: 2, filas: 3, alto: 250 },
      { id: "3x4", etiqueta: "3 × 4", cols: 3, filas: 4, alto: 250 },
      { id: "4x6", etiqueta: "4 × 6", cols: 4, filas: 6, alto: 250 }
    ];
    const capacidad = (t) => {
      const x = TIPOS.find(i => i.id === t);
      return x ? x.cols * x.filas : 0;
    };

    /* ======================================================================
       SECCIÓN: PAPEL — Carta (México) o A4. El tamaño cambia TRES cosas:
         1) la regla @page del CSS (se inyecta desde JS: @page no admite
            variables, así que no se puede hacer con una clase);
         2) la proporción de la hoja en pantalla (--papel-ratio);
         3) el formato del PDF (jsPDF) y su altura de cuadrícula.
       Se guarda en el dispositivo como el resto de los ajustes.
       ==================================================================== */
    const PAPELES = {
      carta: { id: "carta", etiqueta: "Carta", css: "letter", w: 215.9, h: 279.4, alto: 250 },
      a4:    { id: "a4",    etiqueta: "A4",    css: "A4",     w: 210,   h: 297,   alto: 271 }
    };
    const CLAVE_PAPEL = "pictoamigos.papel";
    let papel = "carta";
    try {
      const g = localStorage.getItem(CLAVE_PAPEL);
      if (g && PAPELES[g]) papel = g;
    } catch (e) { /* sin almacenamiento: Carta */ }

    function papelActual() { return PAPELES[papel] || PAPELES.carta; }
    function guardarPapel(id) {
      papel = id;
      try { localStorage.setItem(CLAVE_PAPEL, id); } catch (e) {}
    }

    let tipo = null;
    let elegidos = [];                 // [{ palabra, id }]

    /* SECCIÓN: IMPRIMIR-AGENDAS — llega de la vista de una agenda (botón
       «Imprimir»): sus pasos se precargan en la hoja. Se LIMPIA el estado
       después de leerlo para que una visita normal desde el HOME no arrastre
       la agenda anterior. */
    const agendaPre = ctx.estado.agendaId
      ? buscarAgenda(ctx.estado.agendaId) : null;
    ctx.estado.agendaId = null;

    /* ======================================================================
       SECCIÓN: EXPORTAR-PDF  (Fase F, dentro de PANTALLA-IMPRIMIR)
       Genera la MISMA hoja (Carta215,9×279,4 mm, cuadrícula2×3/3×4/4×6,
       etiquetas y cita de ARASAAC al pie) pero como PDF, para ANDROID —
       donde window.print() no existe en el WebView (issue #3) — y para
       guardar o compartir desde cualquier sitio.
         · jsPDF (MIT,357 KB) se carga BAJO DEMANDA desde js/vendor/.
         · Las imágenes WebP se pasan a JPEG en un <canvas> con fondo
           blanco (jsPDF no entiende WebP); si falta la local, se intenta
           el CDN de ARASAAC y, si tampoco, solo queda la palabra.
         · Entrega: navigator.share con archivo (Android → hoja del
           sistema: guardar, imprimir, Drive…) → descarga → aviso.
       ==================================================================== */
    /* invoke() nativo de Tauri (null en la web). Se usa para el diálogo
       «Guardar como…», para escribir el PDF y para abrirlo después. */
    const invoker = (window.__TAURI_INTERNALS__ &&
                     window.__TAURI_INTERNALS__.invoke) || null;
    let jspdfListo = false;
    function cargarJsPdf() {
      if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(true);
      if (jspdfListo) return Promise.resolve(false);
      return new Promise((resolver) => {
        const sc = document.createElement("script");
        sc.src = "js/vendor/jspdf.min.js";
        sc.onload = () => { jspdfListo = true; resolver(!!(window.jspdf && window.jspdf.jsPDF)); };
        sc.onerror = () => { jspdfListo = true; resolver(false); };
        document.head.appendChild(sc);
      });
    }

    async function pictoJpeg(id) {
      if (!id) return null;
      const rutas = [
        "pictos/" + id + "_300.webp",
        "https://static.arasaac.org/pictograms/" + id + "/" + id + "_300.png"
      ];
      for (const ruta of rutas) {
        try {
          const resp = await fetch(ruta);
          if (!resp.ok) continue;
          const bmp = await createImageBitmap(await resp.blob());
          const lado = Math.max(bmp.width, bmp.height);
          const lienzo = document.createElement("canvas");
          lienzo.width = lado;
          lienzo.height = lado;
          const g = lienzo.getContext("2d");
          g.fillStyle = "#FFFFFF";                    // fondo blanco (como al imprimir)
          g.fillRect(0, 0, lado, lado);
          g.drawImage(bmp, (lado - bmp.width) / 2, (lado - bmp.height) / 2);
          return lienzo.toDataURL("image/jpeg", 0.92);
        } catch (e) { /* siguiente ruta */ }
      }
      return null;
    }

    /** Construye el PDF. `guardar:false` solo devuelve métricas (para tests). */
    async function exportarPdf(opc) {
      const opciones = opc || {};
      if (!tipo) {
        UI.mostrarAviso("Elige arriba el tipo de impresión");
        return null;
      }
      if (!elegidos.length) {
        UI.mostrarAviso("Todavía no has elegido ningún pictograma");
        return null;
      }
      if (!(await cargarJsPdf())) {
        UI.mostrarAviso("No se pudo cargar el generador de PDF");
        return null;
      }

      const def = TIPOS.find(t => t.id === tipo);
      const { jsPDF } = window.jspdf;
      const MARGEN = 10, ALTURA_CITA = 8;
      const papelPDF = papelActual();
      const W = papelPDF.w, H = papelPDF.h;         // Carta o A4, en mm
      const anchoUtil = W - MARGEN * 2;
      const altoUtil = H - MARGEN * 2 - ALTURA_CITA;
      const celdaW = anchoUtil / def.cols;
      const celdaH = altoUtil / def.filas;
      const etiquetaH = 7;                           // mm reservados a la palabra

      // format: "letter" (Carta) o "A4" — el mismo que pinta el @page.
      const doc = new jsPDF({ unit: "mm", format: papelPDF.css, orientation: "portrait" });
      doc.setProperties({ title: "PictoAmigos — pictogramas" });

      const jpegs = await Promise.all(elegidos.map(e => pictoJpeg(e.id)));

      elegidos.forEach((e, i) => {
        const col = i % def.cols;
        const fila = Math.floor(i / def.cols);
        const x = MARGEN + col * celdaW;
        const y = MARGEN + fila * celdaH;

        doc.setDrawColor(170);
        doc.setLineWidth(0.3);
        doc.rect(x, y, celdaW, celdaH);             // recuadro de la celda

        const jpeg = jpegs[i];
        const dispH = celdaH - etiquetaH - 4;
        const lado = Math.min(celdaW - 4, dispH);
        if (jpeg) {
          const ix = x + (celdaW - lado) / 2;
          const iy = y + 2 + (dispH - lado) / 2;
          try { doc.addImage(jpeg, "JPEG", ix, iy, lado, lado, undefined, "FAST"); }
          catch (e) { /* imagen corrupta: solo la palabra */ }
        }

        // palabra debajo, máx2 líneas, centrada
        doc.setTextColor(30);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        let lineas = doc.splitTextToSize(e.palabra, celdaW - 6);
        if (lineas.length > 2) {
          lineas = lineas.slice(0, 2);
          lineas[1] = lineas[1].replace(/\s+$/, "") + "…";
        }
        const baseY = y + celdaH - etiquetaH + 3.5;
        lineas.forEach((l, k) => {
          doc.text(l, x + celdaW / 2, baseY + k * 4, { align: "center" });
        });
      });

      // cita de ARASAAC (obligatoria: CC BY-NC-SA)
      doc.setTextColor(110);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.text("Autor pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). " +
               "Licencia: CC (BY-NC-SA). Propiedad: Gobierno de Aragón (España).",
               W / 2, H - 7, { align: "center", maxWidth: anchoUtil });

      const bytes = doc.output("arraybuffer");
      const nombre = "PictoAmigos-" + tipo + ".pdf";
      const blob = new Blob([bytes], { type: "application/pdf" });

      if (opciones.guardar === false) {
        return { paginas: doc.getNumberOfPages(), bytes: bytes.byteLength,
                 inicio: new TextDecoder().decode(new Uint8Array(bytes, 0, 5)),
                 nombre: nombre };
      }
      // Impresión nativa en Android: solo se necesitan los bytes del PDF.
      if (opciones.soloBytes) return { bytes: bytes, nombre: nombre };

      /* ---- APP EMPAQUETADA (Tauri): «Guardar como…» del sistema ----
         En el WebView de la app el `<a download>` de un blob NO hace nada:
         no hay gestor de descargas (el autor: «PDF guardado: undefined» y el
         fichero no aparecía). Se abre el diálogo NATIVO (plugin dialog) y se
         escribe con fs:
           · escritorio → ruta normal (y dialog mete la ruta en el scope de fs)
           · Android    → content:// del selector; fs lo resuelve con el SAF
         (Ambos casos verificados en el código fuente de los plugins.) */
      if (Voz.tauri && invoker) {
        try {
          const elegida = await invoker("plugin:dialog|save", { options: {
            title: "Guardar la hoja de pictogramas",
            defaultPath: nombre,
            filters: [{ name: "PDF", extensions: ["pdf"] }]
          } });
          if (!elegida) return { resultado: "cancelado", nombre: nombre };
          const ruta = typeof elegida === "string" ? elegida
            : (elegida && (elegida.file || elegida.path)) || "";
          if (!ruta) return { resultado: "fallo", nombre: nombre };
          // Uint8Array → el IPC lo manda como bytes crudos (o como lista JSON
          // en Android); el comando write_file lo acepta de las dos formas.
          await invoker("plugin:fs|write_file", new Uint8Array(bytes), {
            headers: { path: encodeURIComponent(ruta), options: "{}" }
          });
          return { resultado: "guardado", ruta: ruta, nombre: nombre,
                   local: ruta.indexOf("content://") !== 0 };
        } catch (e) {
          UI.mostrarAviso("No se pudo guardar el PDF (" +
            (e && e.message ? e.message : e) + ")");
          return { resultado: "fallo", nombre: nombre };
        }
      }

      // Entrega: compartir (Android) → descarga (escritorio/web)
      const archivo = new File([blob], nombre, { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo], title: "PictoAmigos — pictogramas" });
          return { resultado: "compartido" };
        } catch (e) {
          if (e && e.name === "AbortError") return { resultado: "cancelado" };  // cambió de idea
        }
      }
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        return { resultado: "descargado", nombre: nombre };
      } catch (e) {
        UI.mostrarAviso("No se pudo guardar el PDF: usa la versión web.");
        return { resultado: "fallo" };
      }
    }

    /* ---------------- PUERTA DE ADULTO ---------------- */
    function puerta() {
      /* Igual que en Ajustes, pero con sus textos: el componente es único
         (UI.puertaAdulto). «Volver» lleva al menú en vez de cancelar. */
      UI.puertaAdulto({
        contenedor: raiz,
        aviso: "Herramienta de un adulto: imprime pictogramas para usarlos " +
               "fuera de la app (recortes, horarios, tableros).",
        textoEntrar: "Entrar",
        textoCancelar: "Volver",
        alEntrar: () => {
          herramienta();
          UI.anunciar("Imprimir pictos");
        },
        alCancelar: () => ctx.irA("home", {})
      });
    }

    /* ---------------- HERRAMIENTA (tras la puerta) ---------------- */
    function herramienta() {
      /* Impresión de una agenda (SECCIÓN: IMPRIMIR-AGENDAS): sus pasos en
         orden, con3×4 elegido (12 huecos: aguanta los8 de cualquier
         agenda). El adulto puede quitar o añadir lo que quiera después. */
      if (agendaPre) {
        tipo = "3x4";
        elegidos = agendaPre.pasos.map(p => ({ palabra: p, id: idDe(p) }));
      }

      /* ---- cabecera:3 tipos + la lupa ---- */
      const barra = document.createElement("div");
      barra.className = "barra-imprimir";

      const botones = TIPOS.map(t => {
        const b = UI.boton(t.etiqueta, "boton boton-secundario boton-tipo", () => {
          tipo = t.id;
          const cap = capacidad(tipo);
          if (elegidos.length > cap) elegidos = elegidos.slice(0, cap);
          pintarTipos();
          pintarHoja();
          UI.anunciar("Hoja " + t.etiqueta + ", " + cap + " pictogramas");
        });
        b.dataset.tipo = t.id;
        b.setAttribute("aria-pressed", "false");
        return b;
      });

      const botonBuscar = UI.boton("Buscar pictos", "boton boton-secundario boton-buscar",
        abrirBuscador);
      /* En móvil solo se ve la lupa (así los4 botones caben en UNA línea);
         el texto sigue ahí para escritorio y el aria-label no lo pierde. */
      botonBuscar.setAttribute("aria-label", "Buscar pictos");
      botonBuscar.title = "Buscar pictos";
      botonBuscar.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
        'stroke-linecap="round" aria-hidden="true">' +
        '<circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>' +
        '<span>Buscar pictos</span>';
      barra.append(...botones, botonBuscar);

      /* ---- hoja: cuadrícula + cita de ARASAAC al pie ---- */
      const hoja = document.createElement("div");
      hoja.className = "hoja-imprimir";

      const cuadricula = document.createElement("div");
      cuadricula.className = "cuadricula-hoja";

      const cita = document.createElement("p");
      cita.className = "cita-arasaac";
      cita.textContent = "Autor pictogramas: Sergio Palao. Origen: ARASAAC " +
        "(arasaac.org). Licencia: CC (BY-NC-SA). Propiedad: Gobierno de Aragón (España).";

      hoja.append(cuadricula, cita);

      /* ---- imprimir ---- */
      const acciones = document.createElement("div");
      acciones.className = "acciones-imprimir";
      /* ---- impresión NATIVA en Android (SECCIÓN: IMPRESION-ANDROID) -------
         Issue #3: en Android el WebView no implementa window.print() (wry lo
         deja como no-op), pero SÍ existe impresión nativa: el plugin Kotlin
         ImprimirPlugin entrega el PDF al PrintManager del teléfono y el
         sistema abre SU diálogo (elegir impresora o «Guardar como PDF»). */
      function aBase64(buf) {
        const u8 = new Uint8Array(buf);
        let s = "";
        const TROZO = 0x8000;                 // por trozos: el PDF pesa MB
        for (let i = 0; i < u8.length; i += TROZO) {
          s += String.fromCharCode.apply(null, u8.subarray(i, i + TROZO));
        }
        return btoa(s);
      }

      async function imprimirEnAndroid() {
        try {
          const r = await exportarPdf({ soloBytes: true });
          if (!r || !r.bytes) return;         // cancelado o aviso ya mostrado
          UI.mostrarAviso("Abriendo el diálogo de impresión…");
          await invoker("plugin:imprimir|pdf",
            { bytes: aBase64(r.bytes), titulo: "PictoAmigos — pictogramas" });
        } catch (e) {
          UI.mostrarAviso("No se pudo imprimir: " + (e && e.message ? e.message : e));
          window.Diag && Diag("imprimir android: " + (e && e.message));
        }
      }

      const botonImprimir = UI.boton("Imprimir ahora", "boton-primario", async () => {
        if (!elegidos.length) {
          UI.mostrarAviso("Todavía no has elegido ningún pictograma");
          return;
        }
        if (Voz.tauri && Voz.movil) {
          await imprimirEnAndroid();
          return;
        }
        window.print();
      });
      let rutaGuardada = null;
      const botonAbrir = UI.boton("Abrir PDF", "boton-secundario", async () => {
        if (!rutaGuardada) return;
        try {
          await invoker("plugin:opener|open_path", { path: rutaGuardada });
        } catch (e) {
          UI.mostrarAviso("No se pudo abrir: " + rutaGuardada);
        }
      });
      botonAbrir.hidden = true;

      const botonPdf = UI.boton("Exportar PDF", "boton-secundario", async () => {
        const r = await exportarPdf();
        if (!r) return;
        if (r.resultado === "guardado") {
          UI.mostrarAviso(r.local
            ? "PDF guardado: " + r.nombre
            : "PDF guardado (Descargas): " + r.nombre);
          // En escritorio se puede abrir ya para mandarlo a la impresora.
          if (r.local && invoker) {
            rutaGuardada = r.ruta;
            botonAbrir.hidden = false;
          }
        } else if (r.resultado === "descargado") {
          UI.mostrarAviso("PDF guardado: " + r.nombre);
        } else if (r.resultado === "fallo") {
          UI.mostrarAviso("No se pudo guardar el PDF");
        }
      });
      /* SECCIÓN: PAPEL (selector) — Carta/A4 junto a los botones que lo
         usan. Se guarda en el dispositivo. */
      const selectorPapel = document.createElement("select");
      selectorPapel.className = "selector-papel";
      selectorPapel.setAttribute("aria-label", "Tamaño de papel");
      for (const id of ["carta", "a4"]) {
        const op = document.createElement("option");
        op.value = id;
        op.textContent = PAPELES[id].etiqueta;
        selectorPapel.appendChild(op);
      }
      selectorPapel.value = papel;
      selectorPapel.addEventListener("change", () => {
        if (!PAPELES[selectorPapel.value]) return;
        guardarPapel(selectorPapel.value);
        aplicarPapel();
        pintarHoja();
        UI.anunciar("Papel " + papelActual().etiqueta);
        UI.mostrarAviso("Papel " + papelActual().etiqueta);
      });
      acciones.append(botonImprimir, botonPdf, botonAbrir, selectorPapel);

      function pintarTipos() {
        botones.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tipo === tipo)));
      }

      /** Inyecta la regla @page del tamaño elegido. No se puede usar una
       *  variable CSS en @page, así que se escribe la regla desde JS: se
       *  añade AL FINAL de <head>, después de styles.css, y por la cascada
       *  gana la última (la de styles.css se queda como Carta por defecto
       *  por si el JS no llega a cargar). */
      function aplicarPapel() {
        let st = document.getElementById("estilo-papel");
        if (!st) {
          st = document.createElement("style");
          st.id = "estilo-papel";
          document.head.appendChild(st);
        }
        const p = papelActual();
        st.textContent =
          "@media print { @page { size: " + p.css + " portrait; margin: 10mm; } }";
        // proporción de la hoja en pantalla (Carta215,9/279,4 · A4210/297)
        hoja.style.setProperty("--papel-ratio", p.w + " / " + p.h);
      }

      function pintarHoja() {
        cuadricula.innerHTML = "";
        if (!tipo) {
          cuadricula.className = "cuadricula-hoja sin-tipo";
          const aviso = document.createElement("p");
          aviso.className = "nota-ajustes";
          aviso.textContent = "Elige arriba el tipo de impresión: 2 × 3, 3 × 4 o 4 × 6.";
          cuadricula.appendChild(aviso);
          return;
        }
        const cap = capacidad(tipo);
        cuadricula.className = "cuadricula-hoja tipo-" + tipo;
        /* Las filas se pasan al CSS: en impresión la hoja se acorta
           ~4 mm POR FILA para que todo quepa en UNA sola hoja. */
        const def = TIPOS.find(t => t.id === tipo);
        hoja.style.setProperty("--filas", String(def ? def.filas : 4));
        // La altura útil depende del PAPEL: Carta259,4 mm útiles (250 de
        // hoja + la cita al pie) y A4277 mm →271. Antes iba fija por tipo.
        hoja.style.setProperty("--alto-hoja", papelActual().alto + "mm");
        for (let i = 0; i < cap; i++) {
          const celda = document.createElement("div");
          celda.className = "celda-hoja";
          const dato = elegidos[i];
          if (dato) {
            celda.classList.add("llena");
            celda.appendChild(UI.imagenPicto(dato.id, dato.palabra, 300));
            const etiqueta = document.createElement("span");
            etiqueta.className = "etiqueta";
            etiqueta.textContent = dato.palabra;
            celda.appendChild(etiqueta);
            celda.setAttribute("role", "button");
            celda.setAttribute("tabindex", "0");
            celda.setAttribute("aria-label", "Quitar " + dato.palabra + " de la hoja");
            const quitar = () => { elegidos.splice(i, 1); pintarHoja(); };
            celda.addEventListener("click", quitar);
            celda.addEventListener("keydown", (ev) => {
              if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); quitar(); }
            });
          } else {
            celda.textContent = String(i + 1);
          }
          cuadricula.appendChild(celda);
        }
      }

      /* ---- VENTANA FLOTANTE DE BÚSQUEDA ---- */
      function abrirBuscador() {
        if (!tipo) {
          UI.mostrarAviso("Elige primero el tipo de impresión");
          return;
        }
        if (document.querySelector(".capa-buscar")) return;
        const cap = capacidad(tipo);

        const capa = document.createElement("div");
        capa.className = "capa-buscar";

        const ventana = document.createElement("div");
        ventana.className = "ventana-buscar";
        ventana.setAttribute("role", "dialog");
        ventana.setAttribute("aria-label", "Buscar pictogramas para imprimir");

        const campo = document.createElement("input");
        campo.type = "search";
        campo.className = "campo-buscar-imprimir";
        campo.placeholder = "Buscar pictograma…";
        campo.setAttribute("aria-label", "Buscar pictograma");
        campo.autocomplete = "off";

        /* el contador va en una esquina de la ventana */
        const contador = document.createElement("span");
        contador.className = "contador-buscar";

        const rejilla = document.createElement("div");
        rejilla.className = "rejilla-buscar";

        const acciones = document.createElement("div");
        acciones.className = "acciones";
        /* Aceptar SIEMPRE habilitado: no hace falta llenar la hoja. */
        const aceptar = UI.boton("Aceptar", "boton-primario", () => {
          capa.remove();
          pintarHoja();
          UI.anunciar(elegidos.length + " pictogramas en la hoja");
        });
        acciones.appendChild(aceptar);

        ventana.append(campo, contador, rejilla, acciones);
        capa.appendChild(ventana);
        raiz.appendChild(capa);
        campo.focus();

        /* tocar fuera de la ventana cierra (guarda igual: elegidos vive aquí) */
        capa.addEventListener("click", (ev) => {
          if (ev.target === capa) { capa.remove(); pintarHoja(); }
        });
        campo.addEventListener("input", pintarResultados);

        function vibrar(el) {
          el.classList.remove("vibrar");
          void el.offsetWidth;                 // reinicia la animación
          el.classList.add("vibrar");
          UI.mostrarAviso("La hoja ya está llena: " + cap + " pictogramas");
        }

        function pintarResultados() {
          contador.textContent = elegidos.length + " de " + cap;
          const q = campo.value.trim();
          const scrollo = rejilla.scrollTop;
          rejilla.innerHTML = "";

          let lista;
          if (q.length < 2) {
            /* sin búsqueda se enseñan los ya elegidos (y se pueden quitar) */
            const pista = document.createElement("p");
            pista.className = "nota-ajustes";
            pista.textContent = elegidos.length
              ? "Estos son los elegidos: tócalos para quitarlos."
              : "Escribe al menos 2 letras para buscar pictogramas.";
            rejilla.appendChild(pista);
            lista = elegidos.slice();
          } else {
            /* cambiar la búsqueda NO toca la selección: elegidos se mantiene */
            lista = (Contenido.buscar(q, 60) || []).slice();
          }

          lista.forEach(item => {
            const ya = elegidos.some(e => e.palabra === item.palabra);
            const tarjeta = document.createElement("button");
            tarjeta.type = "button";
            tarjeta.className = "tarjeta tarjeta-seleccion" + (ya ? " seleccionada" : "");
            tarjeta.setAttribute("aria-pressed", String(ya));
            tarjeta.setAttribute("aria-label",
              (ya ? "Quitar " : "Elegir ") + item.palabra + " para imprimir");
            tarjeta.appendChild(UI.imagenPicto(item.id, item.palabra, 300));

            const etiqueta = document.createElement("span");
            etiqueta.className = "etiqueta";
            etiqueta.textContent = item.palabra;
            tarjeta.appendChild(etiqueta);

            const tick = document.createElement("span");
            tick.className = "tick-seleccion";
            tick.setAttribute("aria-hidden", "true");
            tick.textContent = "✅";
            tarjeta.appendChild(tick);

            tarjeta.addEventListener("click", () => {
              const i = elegidos.findIndex(e => e.palabra === item.palabra);
              let dentro;
              if (i >= 0) {
                elegidos.splice(i, 1);                     //2ª vez: se quita
                dentro = false;
              } else if (elegidos.length >= cap) {
                vibrar(tarjeta);                           // hoja llena: rebote
                return;
              } else {
                elegidos.push({ palabra: item.palabra, id: item.id });
                dentro = true;
              }
              /* SECCIÓN: SIN-PARPADEO — ANTES se llamaba a pintarResultados(),
                 que vaciaba la rejilla entera y recreaba TODOS los <img>: cada
                 toque hacía parpadear todos los pictogramas. Ahora se actualiza
                 SOLO la tarjeta tocada (clase, aria y contador); la rejilla no
                 se toca y las imágenes no se vuelven a cargar. */
              tarjeta.classList.toggle("seleccionada", dentro);
              tarjeta.setAttribute("aria-pressed", String(dentro));
              tarjeta.setAttribute("aria-label",
                (dentro ? "Quitar " : "Elegir ") + item.palabra + " para imprimir");
              contador.textContent = elegidos.length + " de " + cap;
            });
            rejilla.appendChild(tarjeta);
          });
          rejilla.scrollTop = scrollo;                    // no saltar arriba
        }

        pintarResultados();
      }

      raiz.append(barra, hoja, acciones);
      pintarTipos();
      aplicarPapel();
      pintarHoja();
    }

    raiz.exportarPdf = exportarPdf;   // para pruebas desde la consola
    puerta();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-AGENDAS  (pantalla «agendas») — FASE C
     --------------------------------------------------------------------------
     Qué hace: agendas visuales «Primero – Después» (rutinas y secuencias).
       · LISTA   → las plantillas de js/data/agendas.js (SECCIÓN:
                   DATOS-AGENDAS-Y-CALMA) + las que el adulto creó.
       · VISTA   → los pasos en orden; el primero se etiqueta «Primero» y el
                   resto «Después». Tocar un paso lo PRONUNCIA; si es el que
                   toca se marca ✓, y si no, una burbuja suave dice cuál va
                   primero (nada de castigos ni colores rojos). Al completar
                   todos: felicitación (SECCIÓN: FELICITACIONES) + «muy bien».
                   El NIÑO SOLO SIGUE la rutina (no la acomoda): es agenda
                   visual de apoyo, no un ejercicio de ordenar. Lo que va
                   marcando SE GUARDA (SECCIÓN: PROGRESO-DE-AGENDAS).
       · EDITOR  → detrás de PUERTA DE ADULTO (js/ui.js): nombra la agenda,
                   busca palabras con Contenido.buscar() y ordena los pasos
                   con ↑ ↓ ✕. También se borran aquí las agendas creadas.

     Guardado: SOLO en localStorage del dispositivo (clave pictoamigos.agendas).
     Sin nombres de niños, sin red, sin recolección (SECCIÓN: PRIVACIDAD).
     ======================================================================== */
  const CLAVE_AGENDAS = "pictoamigos.agendas";
  const AGENDAS_MIN = 2;                 // «Primero – Después» necesita2+
  const AGENDAS_MAX = 8;                 // tope para que la vista quepa sin scroll

  /* ======================================================================
     SECCIÓN: PROGRESO-DE-AGENDAS  (dentro de PANTALLA-AGENDAS)
     ---------------------------------------------------------------------------
     Qué controla: cuántos pasos lleva cumplidos el niño EN CADA AGENDA, para
     que si cierra la app a mitad de la rutina, al volver siga donde estaba
     («el niño va seleccionando las que ya cumplió»: así lo pidió el autor).

     Guardado: localStorage, clave pictoamigos.agendas-progreso =
       { "<id-agenda>": { "fecha": "2026-12-18", "hechos": 2 } }
     → SOLO en el dispositivo, sin nombres de nada (solo conteos).

     Al cambiar de DÍA se empieza de cero: las rutinas son diarias (la de la
     mañana vuelve a estar vacía mañana por la mañana). «Reiniciar» lo borra
     a mano en cualquier momento.
     ==================================================================== */
  const CLAVE_PROGRESO = "pictoamigos.agendas-progreso";

  function hoy() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function leerProgreso(id) {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_PROGRESO) || "null");
      const e = g && g[id];
      if (e && e.fecha === hoy() && typeof e.hechos === "number") {
        return Math.min(Math.max(0, e.hechos), AGENDAS_MAX);
      }
    } catch (e) { /* datos corruptos: se empieza de cero */ }
    return 0;
  }

  function guardarProgreso(id, hechos) {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_PROGRESO) || "null") || {};
      if (hechos <= 0) delete g[id];                    // sin pasos: no estorba
      else g[id] = { fecha: hoy(), hechos: hechos };
      localStorage.setItem(CLAVE_PROGRESO, JSON.stringify(g));
    } catch (e) { /* sin almacenamiento: solo en memoria */ }
  }

  function agendasGuardadas() {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_AGENDAS) || "null");
      if (Array.isArray(g)) {
        return g.filter(a => a && typeof a.id === "string" &&
          typeof a.nombre === "string" && a.nombre.trim() &&
          Array.isArray(a.pasos) && a.pasos.length >= AGENDAS_MIN &&
          a.pasos.length <= AGENDAS_MAX &&
          a.pasos.every(p => typeof p === "string" && p));
      }
    } catch (e) { /* datos corruptos: se empieza de cero */ }
    return [];
  }

  function guardarAgendas(lista) {
    // Solo en el dispositivo: no hay red por medio.
    try { localStorage.setItem(CLAVE_AGENDAS, JSON.stringify(lista)); } catch (e) {}
  }

  function buscarAgenda(id) {
    /* SECCIÓN: AGENDAS-EDITABLES — primero las GUARDADAS: si una plantilla se
       modificó, queda una copia con su MISMO id en pictoamigos.agendas y esa
       gana a la de fábrica. */
    const propia = agendasGuardadas().find(a => a.id === id);
    if (propia) return propia;
    return (window.AGENDAS_PLANTILLA || []).find(a => a.id === id) || null;
  }

  function agendas(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-agendas";

    if (ctx.estado.editorAgendas) {
      editor();
    } else if (ctx.estado.agendaId && buscarAgenda(ctx.estado.agendaId)) {
      vista(ctx.estado.agendaId);
    } else {
      lista();
    }
    return raiz;

    /* ---------------- LISTA DE AGENDAS ---------------- */
    function lista() {
      let guardadas = agendasGuardadas();

      const cabecera = document.createElement("div");
      cabecera.className = "cabecera-nivel";
      const h2 = document.createElement("h2");
      h2.textContent = "Primero – Después";
      const contador = document.createElement("span");
      contador.className = "contador";
      cabecera.append(h2, contador);

      const rejilla = document.createElement("div");
      rejilla.className = "rejilla-niveles";

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      /* Crear/borrar va tras PUERTA DE ADULTO: el niño solo USA las agendas. */
      acciones.appendChild(UI.boton("Crear o borrar agendas", "boton-secundario", () => {
        UI.puertaAdulto({
          contenedor: raiz,
          aviso: "Las agendas se crean y se borran con la puerta de adulto.",
          textoEntrar: "Entrar",
          textoCancelar: "Cancelar",
          alEntrar: () => ctx.irA("agendas", { agendaId: null, editorAgendas: true }),
          alCancelar: () => UI.anunciar("Sin cambios")
        });
      }));

      const pista = document.createElement("p");
      pista.className = "pista-ayuda";
      pista.textContent = "Toca una agenda para seguir sus pasos";

      function tarjetaAgenda(agenda, propia) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tarjeta tarjeta-nivel tarjeta-agenda" + (propia ? " agenda-propia" : "");
        b.style.background = propia ? "#F3EEFF" : "#FFF1DC";
        b.setAttribute("aria-label", "Abrir la agenda " + agenda.nombre +
          ", " + agenda.pasos.length + " pasos");
        b.appendChild(UI.imagenPicto(idDe(agenda.pasos[0]), agenda.pasos[0], 300));

        const t = document.createElement("span");
        t.className = "etiqueta";
        t.textContent = agenda.nombre;
        b.appendChild(t);

        const n = document.createElement("span");
        n.className = "contador-pasos";
        n.setAttribute("aria-hidden", "true");
        n.textContent = agenda.pasos.length + " pasos";
        b.appendChild(n);

        b.addEventListener("click", () =>
          ctx.irA("agendas", { agendaId: agenda.id, editorAgendas: false }));
        return b;
      }

      function pintar() {
        guardadas = agendasGuardadas();
        const porId = new Set(guardadas.map(a => a.id));
        rejilla.innerHTML = "";
        // plantillas NO modificadas (una modificada vive en guardadas con su id)
        (window.AGENDAS_PLANTILLA || []).forEach(a => {
          if (!porId.has(a.id)) rejilla.appendChild(tarjetaAgenda(a, false));
        });
        guardadas.forEach(a => rejilla.appendChild(tarjetaAgenda(a, true)));
        const nFabrica = (window.AGENDAS_PLANTILLA || [])
          .filter(a => !porId.has(a.id)).length;
        contador.textContent = (nFabrica + guardadas.length) + " agendas";
      }

      pintar();
      raiz.append(cabecera, rejilla, acciones, pista);
    }

    /* ---------------- VISTA (la usa el niño) ---------------- */
    function vista(id) {
      const agenda = buscarAgenda(id);
      const pasos = agenda.pasos;
      /* Los primeros N están hechos, en orden. Se RESTAURA de localStorage
         (SECCIÓN: PROGRESO-DE-AGENDAS): si el niño cerró la app a mitad,
         al volver sigue donde estaba. */
      let avanzados = Math.min(leerProgreso(agenda.id), pasos.length);

      const cabecera = document.createElement("div");
      cabecera.className = "cabecera-nivel";

      /* SECCIÓN: BOTON-VOLVER-A-AGENDAS — flecha JUNTO AL TÍTULO que va
         DIRECTO a la lista «Primero – Después». Sin ella, para cambiar de
         agenda había que salir al menú con la casita y entrar otra vez
         (así lo pidió el autor). */
      const volver = document.createElement("button");
      volver.type = "button";
      volver.className = "boton-icono boton-volver-agenda";
      volver.setAttribute("aria-label", "Volver a la lista de agendas");
      volver.title = "Volver a Primero – Después";
      volver.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" ' +
        'stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      volver.addEventListener("click", () =>
        ctx.irA("agendas", { agendaId: null, editorAgendas: false }));

      const h2 = document.createElement("h2");
      h2.textContent = agenda.nombre;

      const izquierda = document.createElement("div");
      izquierda.className = "titulo-con-volver";
      izquierda.append(volver, h2);

      const contador = document.createElement("span");
      contador.className = "contador";
      cabecera.append(izquierda, contador);

      const zona = document.createElement("div");
      zona.className = "pasos-agenda";

      function pintarPasos() {
        zona.innerHTML = "";
        contador.textContent = avanzados + " de " + pasos.length + " pasos";

        pasos.forEach((palabra, i) => {
          if (i > 0) {
            const flecha = document.createElement("span");
            flecha.className = "flecha-paso";
            flecha.setAttribute("aria-hidden", "true");
            flecha.textContent = "→";
            zona.appendChild(flecha);
          }

          const hecho = i < avanzados;
          const b = document.createElement("button");
          b.type = "button";
          b.className = "paso-agenda" + (hecho ? " hecho" : "");
          b.dataset.paso = String(i);
          b.setAttribute("aria-label",
            (i === 0 ? "Primero: " : "Después: ") + palabra +
            (hecho ? " (listo)" : ""));

          const numero = document.createElement("span");
          numero.className = "paso-numero";
          numero.setAttribute("aria-hidden", "true");
          numero.textContent = hecho ? "✓" : String(i + 1);
          b.appendChild(numero);

          b.appendChild(UI.imagenPicto(idDe(palabra), palabra, 300));

          const etiqueta = document.createElement("span");
          etiqueta.className = "etiqueta";
          etiqueta.textContent = palabra;
          b.appendChild(etiqueta);

          const relacion = document.createElement("span");
          relacion.className = "paso-relacion";
          relacion.setAttribute("aria-hidden", "true");
          relacion.textContent = i === 0 ? "Primero" : "Después";
          b.appendChild(relacion);

          b.addEventListener("click", () => {
            /* El último paso es el que completa la agenda: ahí la palabra y
               «muy bien» NO se llaman por separado (compitían y la
               felicitación salía ANTES del pictograma). hablarSecuencia()
               espera a que termine cada una → primero el paso, después
               «muy bien». La campanita suene al instante, igual que en
               Formar Frases (SECCIÓN: PANTALLA-FRASES → comprobar()). */
            const completaAqui = i === avanzados && i + 1 >= pasos.length;
            if (completaAqui) Voz.hablarSecuencia([palabra, "muy bien"], 400);
            else Voz.hablar(palabra);
            UI.anunciar(palabra);
            if (i < avanzados) return;        // ya estaba listo
            if (i > avanzados) {              // fuera de orden: sin castigo,
              UI.burbuja(b,                   // solo se dice cuál va primero
                "Primero va «" + pasos[avanzados] + "»", true);
              return;
            }
            avanzados++;
            guardarProgreso(agenda.id, avanzados);   // queda guardado aunque cierre
            pintarPasos();
            // foco al siguiente paso (teclado/lector de pantalla)
            const sig = zona.querySelector('[data-paso="' + avanzados + '"]');
            if (sig) { try { sig.focus({ preventScroll: true }); } catch (e) {} }
            if (avanzados >= pasos.length) completar(completaAqui);
          });

          zona.appendChild(b);
        });
      }

      function completar(vozYaLanzada) {
        // Si la voz se lanzó con hablarSecuencia([paso, "muy bien"]) aquí NO
        // se vuelve a hablar «muy bien»: saldría antes que el pictograma.
        if (!vozYaLanzada) Voz.hablar("muy bien");
        Voz.sonidoExito();                   // campanita suave
        UI.felicitar(zona, "¡Muy bien!");
        UI.anunciar("¡Agenda completa! " + agenda.nombre);
      }

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      acciones.append(
        UI.boton("Escuchar todo", "boton-secundario", () => Voz.hablarSecuencia(pasos)),
        UI.boton("Reiniciar", "boton-secundario", () => {
          avanzados = 0;
          guardarProgreso(agenda.id, 0);
          pintarPasos();
          UI.anunciar("Agenda reiniciada");
        }),
        /* SECCIÓN: IMPRIMIR-AGENDAS — manda la rutina a la hoja de Imprimir
           Pictos (con su puerta de adulto) ya rellena con sus pasos. */
        UI.boton("Imprimir", "boton-secundario", () =>
          ctx.irA("imprimir", { agendaId: agenda.id })),
        UI.boton("Ver todas", "boton-secundario", () =>
          ctx.irA("agendas", { agendaId: null, editorAgendas: false }))
      );

      const pista = document.createElement("p");
      pista.className = "pista-ayuda";
      pista.textContent = "Toca los pasos en orden: el primero es «Primero» " +
        "y el resto «Después»";

      pintarPasos();
      raiz.append(cabecera, zona, acciones, pista);
    }

    /* ---------------- EDITOR (tras la puerta de adulto) ---------------- */
    function editor() {
      let pasos = [];
      let editandoId = null;      // id de la agenda que se modifica (null = nueva)

      const cabecera = document.createElement("div");
      cabecera.className = "cabecera-nivel";
      const h2 = document.createElement("h2");
      h2.textContent = "Crear o borrar agendas";
      cabecera.appendChild(h2);

      const campoNombre = document.createElement("input");
      campoNombre.type = "text";
      campoNombre.className = "caja-busqueda";
      campoNombre.placeholder = "Nombre de la agenda (opcional)";
      campoNombre.maxLength = 40;
      campoNombre.autocomplete = "off";
      campoNombre.setAttribute("aria-label", "Nombre de la agenda");

      const campoBuscar = document.createElement("input");
      campoBuscar.type = "search";
      campoBuscar.className = "caja-busqueda";
      campoBuscar.placeholder = "Busca una palabra para añadirla…";
      campoBuscar.autocomplete = "off";
      campoBuscar.setAttribute("aria-label", "Buscar palabra para añadir un paso");

      const zonaPasos = document.createElement("div");
      zonaPasos.className = "editor-pasos";

      const resultados = document.createElement("div");
      resultados.className = "rejilla-pictogramas";

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      acciones.append(
        UI.boton("Guardar", "boton-primario", () => {
          if (pasos.length < AGENDAS_MIN) {
            UI.mostrarAviso("Añade al menos " + AGENDAS_MIN + " pasos");
            return;
          }
          const lista = agendasGuardadas();
          const nombre = (campoNombre.value || "").trim() || "Mi agenda";
          if (editandoId) {
            /* modificar una agenda existente (también las de fábrica): se
               guarda con su MISMO id → gana a la plantilla (AGENDAS-EDITABLES) */
            const i = lista.findIndex(x => x.id === editandoId);
            const nueva = { id: editandoId, nombre, pasos: pasos.slice() };
            if (i >= 0) lista[i] = nueva; else lista.push(nueva);
          } else {
            lista.push({ id: "c" + Date.now(), nombre, pasos: pasos.slice() });
          }
          guardarAgendas(lista);
          UI.mostrarAviso("Agenda guardada");
          ctx.irA("agendas", { agendaId: null, editorAgendas: false });
        }),
        UI.boton("Cancelar", "boton-secundario", () =>
          ctx.irA("agendas", { agendaId: null, editorAgendas: false }))
      );

      function pintarPasos() {
        zonaPasos.innerHTML = "";
        if (!pasos.length) {
          const vacio = document.createElement("p");
          vacio.className = "nota-ajustes";
          vacio.textContent = "Añade al menos " + AGENDAS_MIN +
            " pasos (máximo " + AGENDAS_MAX + ").";
          zonaPasos.appendChild(vacio);
          return;
        }
        pasos.forEach((palabra, i) => {
          const fila = document.createElement("div");
          fila.className = "fila-paso";

          const num = document.createElement("span");
          num.className = "paso-numero";
          num.textContent = String(i + 1);

          const t = document.createElement("span");
          t.className = "etiqueta";
          t.textContent = palabra;

          const mover = (desplazamiento, etiqueta) => {
            const j = i + desplazamiento;
            if (j < 0 || j >= pasos.length) return;
            const tmp = pasos[i];
            pasos[i] = pasos[j];
            pasos[j] = tmp;
            pintarPasos();
            UI.anunciar(etiqueta + " " + palabra);
          };

          const subir = UI.boton("↑", "boton-mini", () => mover(-1, "Movido antes:"));
          subir.setAttribute("aria-label", "Mover " + palabra + " antes");
          subir.disabled = i === 0;
          const bajar = UI.boton("↓", "boton-mini", () => mover(1, "Movido después:"));
          bajar.setAttribute("aria-label", "Mover " + palabra + " después");
          bajar.disabled = i === pasos.length - 1;
          const quitar = UI.boton("✕", "boton-mini boton-quitar", () => {
            pasos.splice(i, 1);
            pintarPasos();
            UI.anunciar("Quitado: " + palabra);
          });
          quitar.setAttribute("aria-label", "Quitar " + palabra + " de la agenda");

          fila.append(num, t, subir, bajar, quitar);
          zonaPasos.appendChild(fila);
        });
      }

      function anadir(palabra) {
        if (pasos.indexOf(palabra) >= 0) {
          UI.mostrarAviso("«" + palabra + "» ya está en la agenda");
          return;
        }
        if (pasos.length >= AGENDAS_MAX) {
          UI.mostrarAviso("Máximo " + AGENDAS_MAX + " pasos por agenda");
          return;
        }
        pasos.push(palabra);
        pintarPasos();
        UI.anunciar("Añadido: " + palabra);
      }

      function pintarResultados() {
        const q = (campoBuscar.value || "").trim();
        resultados.innerHTML = "";
        if (q.length < 2) {
          const p = document.createElement("p");
          p.className = "nota-ajustes";
          p.textContent = "Escribe al menos dos letras para buscar.";
          resultados.appendChild(p);
          return;
        }
        const encontradas = (window.Contenido ? Contenido.buscar(q, 40) : []);
        if (!encontradas.length) {
          const p = document.createElement("p");
          p.className = "nota-ajustes";
          p.textContent = "No hay palabras que empiecen por «" + q + "».";
          resultados.appendChild(p);
          return;
        }
        encontradas.forEach(({ palabra, id }) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "tarjeta tarjeta-seleccion tarjeta-anadir";
          b.setAttribute("aria-label", "Añadir " + palabra + " a la agenda");
          b.appendChild(UI.imagenPicto(id, palabra, 300));

          const t = document.createElement("span");
          t.className = "etiqueta";
          t.textContent = palabra;
          b.appendChild(t);

          const tick = document.createElement("span");
          tick.className = "tick-seleccion";
          tick.setAttribute("aria-hidden", "true");
          tick.textContent = "+";
          b.appendChild(tick);

          b.addEventListener("click", () => anadir(palabra));
          resultados.appendChild(b);
        });
      }

      /* ---- agendas creadas (se borran aquí, ya dentro de la puerta) ---- */
      const propias = document.createElement("div");
      propias.className = "editor-propias";

      /* SECCIÓN: AGENDAS-EDITABLES — antes solo se podían CREAR; ahora también
         se MODIFICAN (petición del autor): las de fábrica y las propias. Editar
         una de fábrica guarda una copia con su mismo id (override) y se puede
         RESTAURAR (↺). */
      function filaAgenda(a, esPlantilla, modificada) {
        const fila = document.createElement("div");
        fila.className = "fila-paso";

        const t = document.createElement("span");
        t.className = "etiqueta";
        t.textContent = a.nombre + " (" + a.pasos.length + " pasos)" +
          (modificada ? " · modificada" : "");

        const editar = UI.boton("Editar", "boton-secundario", () => {
          editandoId = a.id;
          pasos = a.pasos.slice();
          campoNombre.value = a.nombre;
          pintarPasos();
          pintarPropias();
          UI.anunciar("Editando " + a.nombre);
          try { campoNombre.scrollIntoView({ block: "nearest" }); } catch (e) {}
        });
        editar.setAttribute("aria-label", "Editar la agenda " + a.nombre);

        fila.append(t, editar);

        if (!esPlantilla) {
          const borrar = UI.boton("✕", "boton-mini boton-quitar", () => {
            guardarAgendas(agendasGuardadas().filter(x => x.id !== a.id));
            guardarProgreso(a.id, 0);                 // su progreso también se va
            if (editandoId === a.id) editandoId = null;
            pintarPropias();
            UI.mostrarAviso("Agenda borrada");
          });
          borrar.setAttribute("aria-label", "Borrar la agenda " + a.nombre);
          fila.appendChild(borrar);
        } else if (modificada) {
          const restaurar = UI.boton("↺", "boton-mini", () => {
            guardarAgendas(agendasGuardadas().filter(x => x.id !== a.id));
            guardarProgreso(a.id, 0);
            if (editandoId === a.id) editandoId = null;
            pintarPropias();
            UI.mostrarAviso("Restaurada la agenda de fábrica");
          });
          restaurar.setAttribute("aria-label", "Restaurar " + a.nombre + " de fábrica");
          fila.appendChild(restaurar);
        }
        return fila;
      }

      function pintarPropias() {
        propias.innerHTML = "";
        const guardadas = agendasGuardadas();
        const porId = new Map(guardadas.map(a => [a.id, a]));

        const titulo = document.createElement("h3");
        titulo.textContent = "Editar una agenda";
        propias.appendChild(titulo);

        (window.AGENDAS_PLANTILLA || []).forEach(a => {
          propias.appendChild(filaAgenda(porId.get(a.id) || a, true, porId.has(a.id)));
        });
        guardadas
          .filter(a => !(window.AGENDAS_PLANTILLA || []).some(p => p.id === a.id))
          .forEach(a => propias.appendChild(filaAgenda(a, false, false)));
      }

      let retardo = null;
      campoBuscar.addEventListener("input", () => {
        clearTimeout(retardo);
        retardo = setTimeout(pintarResultados, 180);
      });
      campoBuscar.addEventListener("search", pintarResultados);

      pintarPasos();
      pintarResultados();
      pintarPropias();
      raiz.append(cabecera, campoNombre, campoBuscar, zonaPasos, resultados,
                  acciones, propias);
      setTimeout(() => campoNombre.focus(), 60);
    }
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-EMOCIONES  (pantalla «emociones») — FASE C
     --------------------------------------------------------------------------
     Qué hace: módulo de emociones y autorregulación (NO es el nivel de
     vocabulario «Emociones» del HOME: esa es una rejilla de palabras).
       1) ELEGIR → «¿Cómo me siento?» con las9 emociones de
          js/data/agendas.js (SECCIÓN: DATOS-AGENDAS-Y-CALMA): mismos pictos
          y MP3 que el nivel de siempre.
       2) CALMA  → la elegida en grande + las ESTRATEGIAS de la emoción
          elegida (EMOCIONES.estrategias) que se pronuncian al tocarlas, con
          las de siempre (EMOCIONES.calma) de respaldo. Además —SOLO para las
          emociones de EMOCIONES.respira (las que piden bajar el ritmo)— un
          EJERCICIO DE RESPIRACIÓN (círculo que crece y encoge con
          «Inhala… / Suelta…», animación SOLO con CSS para que no quede ningún
          temporizador vivo al cambiar de pantalla). Feliz, alegre y sorprendido
          pasan directo a las estrategias: no se les pide «suelta».

     Nada de puntuaciones, cronómetros ni castigos: es un espacio para
     bajar el ritmo. Sin datos personales (ver SECCIÓN: PRIVACIDAD).
     ======================================================================== */
  function emociones(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-emociones";
    let elegida = null;

    const datos = window.EMOCIONES || { palabras: [], calma: [] };

    function cabecera(texto, extra) {
      const c = document.createElement("div");
      c.className = "cabecera-nivel";
      const h2 = document.createElement("h2");
      h2.textContent = texto;
      c.appendChild(h2);
      if (extra) c.appendChild(extra);
      return c;
    }

    function rejilla() {
      const r = document.createElement("div");
      r.className = "rejilla-pictogramas";
      // SECCIÓN: DENSIDAD-DE-TARJETAS — igual que en los niveles.
      if (window.Contenido && Contenido.densidad() !== "auto") {
        r.classList.add("densidad-" + Contenido.densidad());
      }
      return r;
    }

    function pintar() {
      raiz.innerHTML = "";
      if (elegida) faseCalma();
      else faseElegir();
    }

    /* ----1) ¿Cómo me siento? ---- */
    function faseElegir() {
      raiz.appendChild(cabecera("¿Cómo me siento?"));

      const pista = document.createElement("p");
      pista.className = "pista-ayuda";
      pista.textContent = "Toca la cara que sientes ahora";
      raiz.appendChild(pista);

      const r = rejilla();
      datos.palabras.forEach(palabra => {
        r.appendChild(UI.tarjetaPictograma({
          palabra,
          pictoId: idDe(palabra),
          onClic: () => {
            Voz.hablar(palabra);
            UI.anunciar(palabra);
            elegida = palabra;
            pintar();
          }
        }));
      });
      raiz.appendChild(r);
    }

    /* ----2) Calma: respiración (según la emoción) + estrategias ---- */
    function faseCalma() {
      /* La PAUSA DE RESPIRACIÓN sale solo para las emociones de
         EMOCIONES.respira (las que piden bajar el ritmo: triste, enfadado,
         asustado, nervioso, cansado, aburrido). Feliz, alegre y sorprendido
         pasan directo a las estrategias: pedirle «suelta» a quien está
         contento no tiene sentido. Las ESTRATEGIAS son las de la EMOCIÓN
         ELEGIDA (EMOCIONES.estrategias, tabla basada en Zones of
         Regulation + apoyos de calma del ámbito TEA + ESE de preescolar) y
         si alguna emoción no trae la suya se usan las de siempre
         (EMOCIONES.calma). Ver SECCIÓN: DATOS-AGENDAS-Y-CALMA. */
      const conRespirar = (datos.respira || []).indexOf(elegida) >= 0;

      raiz.appendChild(cabecera(conRespirar ? "Respira un momento"
                                            : "¿Qué me ayuda?"));

      // la elegida, en grande (se toca para volver a escucharla)
      const zonaEmocion = document.createElement("div");
      zonaEmocion.className = "emocion-grande";
      zonaEmocion.appendChild(UI.tarjetaPictograma({
        palabra: elegida,
        pictoId: idDe(elegida),
        onClic: () => { Voz.hablar(elegida); UI.anunciar(elegida); }
      }));
      raiz.appendChild(zonaEmocion);

      if (conRespirar) {
        /* SECCIÓN: EJERCICIO-DE-RESPIRACION — todo con CSS: el círculo tarda
           8 s (4 creciendo, 4 encogiendo) y los textos «Inhala…»/«Suelta…»
           cambian a la misma velocidad. Sin timers de JS, al salir de la
           pantalla no queda nada corriendo. Con movimiento reducido se queda
           estático y se enseña «Respira despacio». */
        const respira = document.createElement("div");
        respira.className = "zona-respira";
        respira.setAttribute("role", "img");
        respira.setAttribute("aria-label",
          "Ejercicio de respiración: inhala cuando el círculo crece y suelta " +
          "cuando se hace pequeño");

        const circulo = document.createElement("div");
        circulo.className = "circulo-respira";

        const textos = document.createElement("div");
        textos.className = "textos-respira";
        textos.setAttribute("aria-hidden", "true");
        textos.innerHTML =
          '<span class="texto-inhala">Inhala…</span>' +
          '<span class="texto-suelta">Suelta…</span>' +
          '<span class="texto-estatico">Respira despacio</span>';
        respira.append(circulo, textos);
        raiz.appendChild(respira);

        const pistaRespira = document.createElement("p");
        pistaRespira.className = "pista-ayuda";
        pistaRespira.textContent = "Sigue el círculo: inhala cuando crece, " +
          "suelta cuando se hace pequeño";
        raiz.appendChild(pistaRespira);

        // con respiración el título de arriba es «Respira un momento»:
        // aquí va el de las estrategias. Sin respiración, ese título es ya
        // el de la cabecera y este subtítulo se ahorraría.
        const titulo = document.createElement("h3");
        titulo.className = "subtitulo-calma";
        titulo.textContent = "¿Qué me ayuda?";
        raiz.appendChild(titulo);
      }

      // estrategias de calma: las de la emoción elegida (EMOCIONES
      // .estrategias) o, si esta no trae lista, las de siempre (.calma)
      const r = rejilla();
      const lista = (datos.estrategias && datos.estrategias[elegida]) ||
                    datos.calma || [];
      lista.forEach(palabra => {
        r.appendChild(UI.tarjetaPictograma({
          palabra,
          pictoId: idDe(palabra),
          onClic: () => { Voz.hablar(palabra); UI.anunciar(palabra); }
        }));
      });
      raiz.appendChild(r);

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      acciones.append(
        UI.boton("Elegir otra", "boton-secundario", () => {
          elegida = null;
          pintar();
        }),
        UI.boton("Listo", "boton-primario", () => ctx.irA("home", {}))
      );
      raiz.appendChild(acciones);
    }

    pintar();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PANTALLA-HERRAMIENTAS  (botón «Herramientas» de la cabecera)
     --------------------------------------------------------------------------
     Junta las tres herramientas que antes estaban repartidas por el menú
     principal (Pizarra solo salía en el nivel Avanzado):
       · Pizarra           — ya NO depende del control Avanzado/Básico
       · Primero – Después — agendas visuales
       · Imprimir Pictos   — SIGUE detrás de la puerta de adulto (A × B)
     Se sacan del HOME a propósito: ahí solo queda lo del niño (Formar Frases,
     los temas y ¿Cómo me siento?).
     ======================================================================== */
  function herramientas(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-herramientas";

    const cabecera = document.createElement("div");
    cabecera.className = "cabecera-nivel";
    const h2 = document.createElement("h2");
    h2.textContent = "Herramientas";
    cabecera.appendChild(h2);
    raiz.appendChild(cabecera);

    const rejilla = document.createElement("div");
    rejilla.className = "rejilla-niveles";

    rejilla.appendChild(UI.tarjetaNivel(
      { nombre: "Pizarra", icono: "lápiz", color: "#EAF7EF" },
      () => ctx.irA("pizarra", {})));

    rejilla.appendChild(UI.tarjetaNivel(
      { nombre: "Primero – Después", icono: "cuaderno", color: "#FFF1DC" },
      () => ctx.irA("agendas", { agendaId: null, editorAgendas: false })));

    const tarjetaImprimir = UI.tarjetaNivel(
      { nombre: "Imprimir Pictos", icono: "impresora", color: "#F3EEFF" },
      () => ctx.irA("imprimir", { agendaId: null }));
    tarjetaImprimir.classList.add("tarjeta-buscador");
    rejilla.appendChild(tarjetaImprimir);

    raiz.appendChild(rejilla);

    const pista = document.createElement("p");
    pista.className = "pista-ayuda";
    pista.textContent = "Imprimir Pictos pide confirmación de adulto antes de abrir";
    raiz.appendChild(pista);

    return raiz;
  }


  /* Palabras que NO salen en los juegos (petición del autor: «evitar que salgan
     frases como sangre, partes del cuerpo, menstruación, violentas…»). Es una
     RED de seguridad: hoy el único tema normal que traía algo así es «Casa»
     (cuchillo) — los de «Mi cuerpo y mi seguridad» ya están fuera por ser de
     supervisión de adulto. */
  const JUEGOS_EVITAR = /\b(sangre|menstruac|vagina|pene|culo|pecho|pez[oó]n|testicul|semen|viola|violencia|matar|muerte|muert|arma|pistola|cuchillo|navaja|fusil|guerra|soldado|golpear|herida|pu[ñn]etazo|bofetada|cigarro|droga|borrach|prostitu|suicid|desnud|sexo|sexual|aborto|sida|enfermedad)/i;

  /* Palabras disponibles para LOS JUEGOS: de un tema concreto o de todo lo
     visible, SIN repetir y solo las que tienen pictograma real. Usa
     `nivelesDeJuego` (sin niveles con supervisión de adulto) y salta las
     palabras sensibles (JUEGOS_EVITAR). */
  function palabrasDeJuego(temaId) {
    const todos = nivelesDeJuego();
    const fuentes = temaId ? todos.filter(n => n.id === temaId) : todos;
    const vistas = new Set();
    const salida = [];
    fuentes.forEach(n => (n.palabras || []).forEach(p => {
      const k = String(p || "").trim();
      if (!k || vistas.has(k) || !idDe(k) || JUEGOS_EVITAR.test(k)) return;
      vistas.add(k);
      salida.push(k);
    }));
    return salida;
  }

  /* ==========================================================================
     SECCIÓN: MEMORAMA — juego de pares (petición del autor, v0.3.15)
     ---------------------------------------------------------------------------
     Qué hace: cartas boca abajo con pictogramas; se dan la vuelta de dos en
     dos y hay que encontrar los pares. Se elige el NÚMERO DE PARES y el TEMA
     (o «Todo aleatorio») con el mismo estilo de selector que usa Ajustes; lo
     que sale en cada carta es SIEMPRE aleatorio.
     Dónde vive: tarjeta en la zona «Juegos» del HOME (SECCIÓN: ZONA-JUEGOS).
     Trampas evitadas (medidas, no intuidas):
       · Los valores de `crearSegmentos` van como CADENA: la función compara
         contra `dataset.valor`, que siempre es string; con números no quedaba
         ninguno seleccionado tras tocar.
       · Al girar una carta se cambia la CLASE del nodo existente (no se
         reconstruye): si se recrea el nodo, la transición3D no se anima y la
         carta «aparece» ya dada vuelta.
       · El `setTimeout` de los fallos comprueba `tablero.isConnected`: si el
         niño sale de la pantalla, no se toca un tablero ya desechado.
       · Solo cartas con pictograma real (`idDe`): si una palabra no tiene
         imagen, la tarjeta se quedaría en el respaldo de texto.
     ======================================================================== */
  function memorama(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-memorama";

    /* Opciones recordadas entre visitas (viven en ctx.estado, como fraseIdx). */
    const op = ctx.estado.memorama ||
      (ctx.estado.memorama = { pares: "4", tema: "" });

    let cartas = [];            // [{palabra, id, bocaArriba, emparejada}]
    let seleccion = [];         // posiciones boca arriba sin emparejar
    let bloqueado = false;      // esperando a que se tapen las fallidas
    let paresJugados = 0;
    let aciertos = 0;

    /* ------------------------- barra de opciones ------------------------- */
    const barra = document.createElement("div");
    barra.className = "opciones-juego";

    const filaPares = document.createElement("div");
    filaPares.className = "fila-opcion-juego";
    const txtPares = document.createElement("span");
    txtPares.className = "etiqueta-opcion";
    txtPares.textContent = "Pares";
    filaPares.append(txtPares, crearSegmentos(
      [["3", "3"], ["4", "4"], ["6", "6"], ["8", "8"]],
      op.pares,
      (v) => { op.pares = v; repartir(); }
    ));
    barra.appendChild(filaPares);

    const temas = nivelesDeJuego().filter(n => (n.palabras || []).length >= 3);
    barra.appendChild(crearSelector(
      "Tema",
      [["", "Todo aleatorio"]].concat(temas.map(n => [n.id, n.nombre])),
      op.tema || "",
      (v) => { op.tema = v; repartir(); }
    ));
    raiz.appendChild(barra);

    /* ------------------------------ tablero ------------------------------ */
    const tablero = document.createElement("div");
    tablero.className = "rejilla-memorama";
    raiz.appendChild(tablero);

    const acciones = document.createElement("div");
    acciones.className = "acciones";
    acciones.appendChild(UI.boton("Barajar", "boton-secundario", () => repartir()));
    raiz.appendChild(acciones);

    /* ---------------------------- partida ------------------------------- */
    function repartir() {
      raiz.classList.remove("con-celebracion");
      bloqueado = false;
      seleccion = [];
      aciertos = 0;

      const disponibles = palabrasDeJuego(op.tema);
      paresJugados = Math.min(Number(op.pares) || 4, disponibles.length);
      if (paresJugados < Number(op.pares)) {
        UI.mostrarAviso("Aquí solo hay " + paresJugados +
          " pictogramas; se juega con " + paresJugados + " pares");
      }
      const elegidas = UI.barajar(disponibles).slice(0, paresJugados);
      cartas = UI.barajar(elegidas.flatMap(p => [p, p])).map(p => ({
        palabra: p, id: idDe(p), bocaArriba: false, emparejada: false
      }));
      pintar();
    }

    function pintar() {
      tablero.innerHTML = "";
      const n = cartas.length;
      /* Columnas por ORIENTACIÓN (las pinta el JS; la media query de
         apaisado usa --cols-ap). Medido en390×844:3/4 columnas dejan cartas
         de82×89 y TODO cabe sin scroll. En844×390 con las mismas4 columnas la
         carta salía188×204 y el tablero medía418 px en una pantalla de390
         (259 px fuera del borde): en apaisado va una FILA si cabe —
         8 cartas →89×97,12 →56×61 — y solo se parte en dos si son16. */
      tablero.style.setProperty("--cols", n <= 6 ? "3" : "4");
      tablero.style.setProperty("--cols-ap", String(n <= 12 ? n : Math.ceil(n / 2)));
      cartas.forEach((c, i) => tablero.appendChild(carta(c, i)));
    }

    function clasesDe(c) {
      return "carta-memorama" +
        (c.bocaArriba || c.emparejada ? " boca-arriba" : "") +
        (c.emparejada ? " pareja" : "");
    }

    function repintarCarta(i) {
      const el = tablero.children[i];         // MISMO nodo: así se anima el giro
      if (!el) return;
      const c = cartas[i];
      el.className = clasesDe(c);
      el.setAttribute("aria-label",
        (c.bocaArriba || c.emparejada) ? c.palabra : "Carta boca abajo");
    }

    function carta(c, i) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = clasesDe(c);
      b.dataset.pos = String(i);
      b.setAttribute("aria-label",
        (c.bocaArriba || c.emparejada) ? c.palabra : "Carta boca abajo");

      const frente = document.createElement("span");
      frente.className = "cara cara-frente";
      frente.appendChild(UI.imagenPicto(c.id, c.palabra, 300));
      const etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta";
      etiqueta.textContent = c.palabra;
      frente.appendChild(etiqueta);

      const atras = document.createElement("span");
      atras.className = "cara cara-atras";
      atras.setAttribute("aria-hidden", "true");

      b.append(frente, atras);
      b.addEventListener("click", () => tocar(i));
      return b;
    }

    function tocar(i) {
      if (bloqueado) return;
      const c = cartas[i];
      if (!c || c.emparejada || c.bocaArriba) return;

      c.bocaArriba = true;
      seleccion.push(i);
      repintarCarta(i);
      Voz.hablar(c.palabra);                  // suena la palabra al descubrirla
      UI.anunciar(c.palabra);
      if (seleccion.length < 2) return;

      const a = seleccion[0];
      const b = seleccion[1];
      seleccion = [];

      if (cartas[a].palabra === cartas[b].palabra) {
        cartas[a].emparejada = cartas[b].emparejada = true;
        repintarCarta(a);
        repintarCarta(b);
        aciertos++;
        if (aciertos >= paresJugados) {
          UI.felicitar(raiz, "¡Muy bien! Encontraste todos los pares");
          Voz.hablar("¡Muy bien!");
          UI.anunciar("¡Muy bien! Encontraste todos los pares");
        }
        return;
      }

      bloqueado = true;                        // fallo: se tapan tras un momento
      setTimeout(() => {
        if (!tablero.isConnected) { bloqueado = false; return; }
        cartas[a].bocaArriba = false;
        cartas[b].bocaArriba = false;
        repintarCarta(a);
        repintarCarta(b);
        bloqueado = false;
      }, 900);
    }

    repartir();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: PUZZLE — rompecabezas (petición del autor, v0.3.16)
     ---------------------------------------------------------------------------
     Qué hace: se elige un pictograma al AZAR, se parte en4/6/9 piezas y hay
     que armarlo. La imagen COMPLETA se ve pequeña en una esquina (la pista, en
     la barra de opciones) y el tablero ocupa todo el ancho. Las piezas salen
     REVUELTAS: se toca una y luego otra para intercambiarlas.
     Trampas (medidas, no intuidas):
       · Las piezas son porcentajes de fondo (`background-size` cols×100 % y
         `background-position` c/(cols−1)×100 %): si el tablero no fuera
         CUADRADO como el picto (medido:299×299), la imagen saldría estirada.
       · En apaisado el tablero se limita por ALTO: con el ancho completo
         medía796×796 en una pantalla de390.
       · La pista NO va encima del tablero: taparía una pieza.
     ======================================================================== */
  function puzzle(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-puzzle";
    const op = ctx.estado.puzzle ||
      (ctx.estado.puzzle = { piezas: "4", tema: "" });

    const DIMS = { "4": [2, 2], "6": [3, 2], "9": [3, 3] };
    let cols = 2, rows = 2, orden = [], elegida = null, ganado = false;
    let urlImagen = "";          // la del picto: la necesitan TODAS las piezas

    /* ------------------------------ barra ------------------------------- */
    const barra = document.createElement("div");
    barra.className = "opciones-juego";

    const filaPiezas = document.createElement("div");
    filaPiezas.className = "fila-opcion-juego";
    const txtPiezas = document.createElement("span");
    txtPiezas.className = "etiqueta-opcion";
    txtPiezas.textContent = "Piezas";
    filaPiezas.append(txtPiezas, crearSegmentos(
      [["4", "4"], ["6", "6"], ["9", "9"]], op.piezas,
      v => { op.piezas = v; repartir(); }));
    barra.appendChild(filaPiezas);

    const temas = nivelesDeJuego().filter(n => (n.palabras || []).length >= 3);
    barra.appendChild(crearSelector("Tema",
      [["", "Todo aleatorio"]].concat(temas.map(n => [n.id, n.nombre])),
      op.tema || "", v => { op.tema = v; repartir(); }));

    const pista = document.createElement("div");
    pista.className = "pista-rompecabezas";
    pista.setAttribute("aria-hidden", "true");
    barra.appendChild(pista);
    raiz.appendChild(barra);

    const tablero = document.createElement("div");
    tablero.className = "rejilla-rompecabezas";
    raiz.appendChild(tablero);

    const acciones = document.createElement("div");
    acciones.className = "acciones";
    acciones.appendChild(UI.boton("Otra imagen", "boton-secundario", () => repartir()));
    raiz.appendChild(acciones);

    /* ----------------------------- partida ----------------------------- */
    function repartir() {
      raiz.classList.remove("con-celebracion");
      elegida = null;
      ganado = false;
      const disponibles = palabrasDeJuego(op.tema);
      if (!disponibles.length) {
        UI.mostrarAviso("No hay pictogramas para jugar aquí");
        return;
      }
      const palabra = UI.barajar(disponibles)[0];
      const id = idDe(palabra);
      const d = DIMS[op.piezas] || DIMS["4"];
      cols = d[0];
      rows = d[1];
      const n = cols * rows;
      do { orden = UI.barajar(Array.from({ length: n }, (_, i) => i)); }
      while (n > 1 && orden.every((v, i) => v === i));   // nunca ya resuelto

      const url = UI.urlPicto(id, 300);
      urlImagen = url || "";      // OJO: sin esto las piezas salían en BLANCO
      pista.style.backgroundImage = url ? 'url("' + url + '")' : "";
      pista.setAttribute("aria-label", "Así queda: " + palabra);
      pintar();
    }

    function pintar() {
      tablero.innerHTML = "";
      tablero.style.setProperty("--cols", String(cols));
      tablero.style.setProperty("--rows", String(rows));
      orden.forEach((_, i) => tablero.appendChild(pieza(i)));
    }

    function pintarFondo(el, idx) {
      const c = idx % cols, r = Math.floor(idx / cols);
      el.style.backgroundImage = urlImagen ? 'url("' + urlImagen + '")' : "";
      el.style.backgroundSize = (cols * 100) + "% " + (rows * 100) + "%";
      el.style.backgroundPosition =
        (cols > 1 ? (c / (cols - 1)) * 100 : 0) + "% " +
        (rows > 1 ? (r / (rows - 1)) * 100 : 0) + "%";
    }

    /* Arrastrar una pieza sobre otra = intercambiarlas (petición del autor:
       «permitir arrastrar las piezas a su lugar»). El toque sin mover sigue
       siendo seleccionar, como antes. */
    let arrastreP = null;
    let ignorarClicPuzzle = 0;

    function resaltarPieza(x, y) {
      const previa = tablero.querySelector(".pieza-rompecabezas.sobre");
      if (previa) previa.classList.remove("sobre");
      const el = document.elementFromPoint(x, y);
      const p = el && el.closest && el.closest(".pieza-rompecabezas");
      if (p && p !== (arrastreP && arrastreP.el)) p.classList.add("sobre");
    }

    function pieza(i) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pieza-rompecabezas" + (elegida === i ? " elegida" : "");
      b.dataset.pos = String(i);
      b.setAttribute("aria-label", "Pieza " + (i + 1));
      pintarFondo(b, orden[i]);
      b.addEventListener("click", () => tocar(i));
      b.addEventListener("pointerdown", (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        if (ganado) return;
        arrastreP = { i, el: b, id: ev.pointerId, x: ev.clientX, y: ev.clientY, activo: false };
        try { b.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      b.addEventListener("pointermove", (ev) => {
        if (!arrastreP || arrastreP.id !== ev.pointerId) return;
        if (!arrastreP.activo) {
          if (Math.hypot(ev.clientX - arrastreP.x, ev.clientY - arrastreP.y) < 12) return;
          arrastreP.activo = true;
          b.classList.add("arrastrando");
          UI.vibrar(22);
        }
        resaltarPieza(ev.clientX, ev.clientY);
      });
      const soltar = (ev, cancelado) => {
        if (!arrastreP || arrastreP.id !== ev.pointerId) return;
        const a = arrastreP;
        arrastreP = null;
        try { b.releasePointerCapture(ev.pointerId); } catch (e) {}
        if (!a.activo) return;                 // fue un toque: lo hace el click
        ignorarClicPuzzle = Date.now() + 300;  // su click posterior no cuenta
        b.classList.remove("arrastrando");
        const previa = tablero.querySelector(".pieza-rompecabezas.sobre");
        if (previa) previa.classList.remove("sobre");
        if (cancelado) return;
        const el = document.elementFromPoint(ev.clientX, ev.clientY);
        const otra = el && el.closest && el.closest(".pieza-rompecabezas");
        if (!otra) return;
        const j = Number(otra.dataset.pos);
        if (j !== a.i && !ganado) intercambiar(a.i, j);
      };
      b.addEventListener("pointerup", (ev) => soltar(ev, false));
      b.addEventListener("pointercancel", (ev) => soltar(ev, true));
      return b;
    }

    function intercambiar(a, b) {
      const tmp = orden[a];
      orden[a] = orden[b];
      orden[b] = tmp;
      elegida = null;
      repintar(a);
      repintar(b);
      if (orden.every((v, k) => v === k)) vencer();
    }

    function repintar(i) {
      const el = tablero.children[i];
      if (!el) return;
      el.className = "pieza-rompecabezas" + (elegida === i ? " elegida" : "");
      pintarFondo(el, orden[i]);
    }

    function tocar(i) {
      if (ganado) return;
      if (Date.now() < ignorarClicPuzzle) return;   // viene de un arrastre
      if (elegida === null) { elegida = i; repintar(i); return; }
      if (elegida === i) { elegida = null; repintar(i); return; }
      intercambiar(elegida, i);
    }

    function vencer() {
      ganado = true;
      UI.felicitar(raiz, "¡Muy bien! Has armado el rompecabezas");
      Voz.hablar("¡Muy bien!");
      UI.anunciar("¡Muy bien! Has armado el rompecabezas");
    }

    repartir();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: LETRAS — «busca la letra» (petición del autor, v0.3.16)
     ---------------------------------------------------------------------------
     Qué hace: una LÁMINA con una letra (arriba, en la barra) y una CUADRÍCULA
     de letras aleatorias donde ESA letra sale VARIAS veces; el niño toca las
     iguales y se quedan en verde. La letra sale ALEATORIA por defecto y el
     maestro puede fijarla con el selector (petición: «que sea aleatoria o que
     la elija el maestro»). La cuadrícula también se elige (4×4 ·5×5 ·7×5).
     ======================================================================== */
  function letras(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-letras";
    const op = ctx.estado.letras ||
      (ctx.estado.letras = { letra: "", tam: "5" });

    const ABECEDARIO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const TAM = { "4": [4, 4], "5": [5, 5], "35": [7, 5] };
    let objetivo = "A", celdas = [], acertadas = 0, totalObjetivo = 0, ganado = false;

    /* ------------------------------ barra ------------------------------- */
    const barra = document.createElement("div");
    barra.className = "opciones-juego";

    barra.appendChild(crearSelector("Letra",
      [["", "Aleatorio"]].concat(ABECEDARIO.map(l => [l, l])),
      op.letra || "", v => { op.letra = v; repartir(); }));

    const filaTam = document.createElement("div");
    filaTam.className = "fila-opcion-juego";
    const txtTam = document.createElement("span");
    txtTam.className = "etiqueta-opcion";
    txtTam.textContent = "Cuadrícula";
    filaTam.append(txtTam, crearSegmentos(
      [["4", "4×4"], ["5", "5×5"], ["35", "7×5"]], op.tam,
      v => { op.tam = v; repartir(); }));
    barra.appendChild(filaTam);

    /* La LÁMINA: la letra a buscar, grande y en una esquina (arriba dcha.) */
    const lamina = document.createElement("div");
    lamina.className = "lamina-letra";
    barra.appendChild(lamina);
    raiz.appendChild(barra);

    const tablero = document.createElement("div");
    tablero.className = "rejilla-letras";
    raiz.appendChild(tablero);

    const acciones = document.createElement("div");
    acciones.className = "acciones";
    acciones.appendChild(UI.boton("Otra", "boton-secundario", () => repartir()));
    raiz.appendChild(acciones);

    /* ----------------------------- partida ----------------------------- */
    function repartir() {
      raiz.classList.remove("con-celebracion");
      acertadas = 0;
      ganado = false;
      const d = TAM[op.tam] || TAM["5"];
      const cols = d[0], rows = d[1], n = cols * rows;

      objetivo = op.letra && ABECEDARIO.includes(op.letra)
        ? op.letra
        : UI.barajar(ABECEDARIO)[0];

      /* La objetivo sale VARIAS veces (20 % de la cuadrícula, mínimo3) y en
         el resto NO aparece: si no, el niño no sabría cuáles son. */
      totalObjetivo = Math.max(3, Math.round(n / 5));
      const resto = ABECEDARIO.filter(l => l !== objetivo);
      const letras = [];
      for (let i = 0; i < totalObjetivo; i++) letras.push(objetivo);
      while (letras.length < n) letras.push(resto[Math.floor(Math.random() * resto.length)]);
      celdas = UI.barajar(letras).map(l => ({ letra: l, ok: false }));

      lamina.textContent = objetivo;
      lamina.setAttribute("aria-label", "Busca todas las " + objetivo);
      pintar();
    }

    function pintar() {
      const d = TAM[op.tam] || TAM["5"];
      tablero.innerHTML = "";
      tablero.style.setProperty("--cols", String(d[0]));
      tablero.style.setProperty("--rows", String(d[1]));
      celdas.forEach((c, i) => tablero.appendChild(celda(c, i)));
    }

    function celda(c, i) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "celda-letra" + (c.ok ? " acertada" : "");
      b.textContent = c.letra;
      b.setAttribute("aria-label", c.letra + (c.ok ? ", encontrada" : ""));
      b.addEventListener("click", () => tocar(i));
      return b;
    }

    function tocar(i) {
      if (ganado) return;
      const c = celdas[i];
      if (c.ok) return;
      const el = tablero.children[i];
      if (c.letra === objetivo) {
        c.ok = true;
        acertadas++;
        el.className = "celda-letra acertada";
        el.setAttribute("aria-label", c.letra + ", encontrada");
        if (acertadas >= totalObjetivo) vencer();
        return;
      }
      /* fallo: parpadea en rojo (mismo keyframes que los huecos de Formar
         Frases) y NO se queda marcada, para que pueda seguir buscando. */
      el.classList.remove("error");
      void el.offsetWidth;                   // reinicia la animación
      el.classList.add("error");
    }

    function vencer() {
      ganado = true;
      const txt = "¡Muy bien! Has encontrado todas las " + objetivo;
      UI.felicitar(raiz, txt);
      Voz.hablar("¡Muy bien!");
      UI.anunciar(txt);
    }

    repartir();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: ATENCION — «copia el patrón» (petición del autor, v0.3.17)
     ---------------------------------------------------------------------------
     Qué hace: dos cuadros de puntos — uno con el patrón dibujado y otro en
     blanco. El niño toca los puntos EN ORDEN (como el patrón de bloqueo del
     móvil) y, cuando lleva los mismos puntos que el modelo, se compara el
     trazo: en verde si coincide, en rojo si no (y se limpia para reintentar).

     Las REGLAS NO viven aquí: es la primera pantalla hecha siguiendo la
     preferencia «RUST PRIMERO» de AGENTS. El patrón, la comparación y la
     subida de nivel los decide `logica/src/atencion.rs` a través del wasm
     (`Logica.atencion_camino / _coincide / _avanzar / _nivel`) con15 pruebas
     en Rust. Aquí solo queda el DOM: pintar puntos y trazos, leer clics,
     enseñar verde/rojo y guardar el progreso en localStorage.

     Progresión (petición del autor): rejilla 3×3 (básico) → 4×4; dentro de
     cada una, 3 → 4 → 5 → 7 → 8 → 9 puntos (el 6 se salta) y `POR_NIVEL`
     aciertos por dificultad («2 o 3» →3).
     ======================================================================== */
  function atencion(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-atencion";
    const CLAVE = "pictoamigos.atencion";

    let progreso = { lado: 3, nivel: 0, hechos: 0 };
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) || "null");
      if (g && g.lado && typeof g.nivel === "number") progreso = g;
    } catch (e) { /* sin almacenamiento: siempre se empieza de cero */ }

    let modelo = [], mio = [], comparando = false, bloqueado = false;
    const sinLogica = () => !(window.Logica && Logica.atencion_camino);

    /* ------------------------------ barra ------------------------------ */
    const barra = document.createElement("div");
    barra.className = "opciones-juego";

    const filaRejilla = document.createElement("div");
    filaRejilla.className = "fila-opcion-juego";
    const txtRejilla = document.createElement("span");
    txtRejilla.className = "etiqueta-opcion";
    txtRejilla.textContent = "Cuadrícula";
    filaRejilla.append(txtRejilla, crearSegmentos(
      [["3", "3×3"], ["4", "4×4"]], String(progreso.lado),
      v => { progreso = { lado: Number(v), nivel: 0, hechos: 0 }; guardar(); repartir(); }));
    barra.appendChild(filaRejilla);

    const indicador = document.createElement("p");
    indicador.className = "indicador-atencion";
    barra.appendChild(indicador);
    raiz.appendChild(barra);

    /* -------------------------- los dos cuadros -------------------------- */
    const par = document.createElement("div");
    par.className = "par-patrones";

    function crearGrupo(etiqueta, editable) {
      const g = document.createElement("figure");
      g.className = "grupo-patron";
      const f = document.createElement("div");
      f.className = "marco-patron " + (editable ? "nino" : "modelo");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      // "none": si el cuadro no fuera exactamente cuadrado, las líneas (que
      // van en el viewBox) se desalinearían de los puntos (que van en %).
      svg.setAttribute("preserveAspectRatio", "none");
      f.appendChild(svg);
      const pie = document.createElement("figcaption");
      pie.textContent = etiqueta;
      g.append(f, pie);
      par.appendChild(g);
      return f;
    }

    const marcoModelo = crearGrupo("Patrón", false);
    const marcoNino = crearGrupo("Tu trazo", true);
    raiz.appendChild(par);

    const acciones = document.createElement("div");
    acciones.className = "acciones";
    acciones.appendChild(UI.boton("Borrar", "boton-secundario", borrar));
    acciones.appendChild(UI.boton("Otra", "boton-secundario", repartir));
    raiz.appendChild(acciones);

    /* ------------------------------ pintar ------------------------------ */
    /* OJO: el paso se calcula AL PINTAR, no al crear la función. Si se
       calculara antes, cambiar de 3×3 a 4×4 dejaría las líneas con el paso
       viejo y NO CUADRARIAN con los puntos (medido en el móvil del autor:
       «en 4×4 no cuadran las líneas y los puntos»). */
    function pintarTrazo(f, camino) {
      const paso = 80 / (progreso.lado - 1);
      const xy = i => [10 + (i % progreso.lado) * paso,
                       10 + Math.floor(i / progreso.lado) * paso];
      const svg = f.querySelector("svg");
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      for (let k = 1; k < (camino || []).length; k++) {
        const [x1, y1] = xy(camino[k - 1]);
        const [x2, y2] = xy(camino[k]);
        const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
        l.setAttribute("x1", x1); l.setAttribute("y1", y1);
        l.setAttribute("x2", x2); l.setAttribute("y2", y2);
        svg.appendChild(l);
      }
    }

    function pintarPuntos(f, editable) {
      [...f.querySelectorAll(".punto-patron")].forEach(e => e.remove());
      const paso = 80 / (progreso.lado - 1);
      for (let i = 0; i < progreso.lado * progreso.lado; i++) {
        const b = document.createElement(editable ? "button" : "span");
        if (editable) b.type = "button";
        b.className = "punto-patron";
        b.dataset.pos = String(i);
        b.style.left = (10 + (i % progreso.lado) * paso) + "%";
        b.style.top = (10 + Math.floor(i / progreso.lado) * paso) + "%";
        b.setAttribute("aria-label", "Punto " + (i + 1));
        if (editable) b.addEventListener("click", () => tocar(i));
        f.appendChild(b);
      }
    }

    function tocados(f, limpiar) {
      f.querySelectorAll(".punto-patron.tocado").forEach(e =>
        e.classList[limpiar ? "remove" : "add"]("tocado"));
    }

    /* ------------------------------ partida ----------------------------- */
    function guardar() {
      try { localStorage.setItem(CLAVE, JSON.stringify(progreso)); } catch (e) {}
    }

    function pintarIndicador() {
      if (sinLogica()) { indicador.textContent = ""; return; }
      try {
        const e = JSON.parse(Logica.atencion_nivel(progreso.nivel));
        indicador.textContent = e.puntos + " puntos · " + progreso.hechos +
                               " de " + e.porNivel;
      } catch (err) { indicador.textContent = ""; }
    }

    function repartir() {
      raiz.classList.remove("con-celebracion");
      mio = [];
      comparando = false;
      bloqueado = false;
      marcoNino.classList.remove("bien", "mal");
      pintarIndicador();
      if (sinLogica()) {
        UI.mostrarAviso("No se pudo cargar la lógica del juego");
        return;
      }
      const puntos = JSON.parse(Logica.atencion_nivel(progreso.nivel)).puntos;
      const semilla = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      modelo = Array.from(Logica.atencion_camino(progreso.lado, puntos, semilla));
      pintarPuntos(marcoModelo, false);
      pintarPuntos(marcoNino, true);
      pintarTrazo(marcoModelo, modelo);
      pintarTrazo(marcoNino, []);
    }

    /** Añade un punto al trazo (lo usan el toque Y el deslizar el dedo).
        Devuelve false si ya no se puede: completado, repetido o bloqueado. */
    function anadir(i) {
      if (bloqueado || comparando) return false;
      if (mio.includes(i)) return false;           // un punto no se repite
      if (mio.length >= modelo.length) return false;   // ni de más: el modelo manda
      mio.push(i);
      pintarTrazo(marcoNino, mio);
      const b = marcoNino.querySelector('.punto-patron[data-pos="' + i + '"]');
      if (b) b.classList.add("tocado");
      /* micro-vibración al seleccionar un punto: en Android va por el plugin
         nativo (VibrarPlugin.kt → UI.vibrar), porque navigator.vibrate no
         mueve el motor en el WebView; en la web usa navigator.vibrate.
         30 ms × nivel (suave 21 · normal 30 · fuerte 45). */
      UI.vibrar(30);
      return true;
    }

    function tocar(i) {
      anadir(i);
      if (mio.length === modelo.length) comprobar();
    }

    /* ===== DESLIZAR EL DEDO (además de tocar) — como el bloqueo del móvil =====
       Petición del autor para el móvil: «no solo seleccionar punto por punto,
       sino deslizar el dedo en pantalla táctil».
       Clave: el paso se detecta por el SEGMENTO entre la posición anterior y
       la actual, NO por la posición puntual — así un gesto rápido no se salta
       un punto. Los cruzados se añaden en orden de avance. */
    function coord(ev) {
      const r = marcoNino.getBoundingClientRect();
      return [(ev.clientX - r.left) / r.width * 100,
              (ev.clientY - r.top) / r.height * 100];
    }

    function posicion(i) {
      const paso = 80 / (progreso.lado - 1);
      return [10 + (i % progreso.lado) * paso,
              10 + Math.floor(i / progreso.lado) * paso];
    }

    /** Punto más cercano a (x,y), si está a menos de media distancia entre puntos. */
    function cercano(x, y) {
      const paso = 80 / (progreso.lado - 1);
      let mejor = -1, dMejor = Infinity;
      for (let i = 0; i < progreso.lado * progreso.lado; i++) {
        const [cx, cy] = posicion(i);
        const d = Math.hypot(cx - x, cy - y);
        if (d < dMejor) { dMejor = d; mejor = i; }
      }
      return dMejor <= paso / 2 ? mejor : -1;
    }

    /** Puntos LIBRES que toca el segmento (x0,y0)→(x1,y1), en orden de avance. */
    function cruzados(x0, y0, x1, y1) {
      const paso = 80 / (progreso.lado - 1);
      const radio = paso / 2;
      const dx = x1 - x0, dy = y1 - y0;
      const largo2 = dx * dx + dy * dy;
      const salida = [];
      for (let i = 0; i < progreso.lado * progreso.lado; i++) {
        if (mio.includes(i)) continue;
        const [cx, cy] = posicion(i);
        let t = largo2 > 0 ? ((cx - x0) * dx + (cy - y0) * dy) / largo2 : 0;
        t = Math.max(0, Math.min(1, t));
        if (Math.hypot(cx - (x0 + t * dx), cy - (y0 + t * dy)) <= radio) {
          salida.push({ i, t });
        }
      }
      return salida.sort((a, b) => a.t - b.t).map(o => o.i);
    }

    let arrastrando = false, ultimo = null;

    marcoNino.addEventListener("pointerdown", ev => {
      if (bloqueado || comparando) return;
      const [x, y] = coord(ev);
      const i = cercano(x, y);
      if (i < 0) return;
      ev.preventDefault();                 // que no se mueva la página
      try { marcoNino.setPointerCapture(ev.pointerId); } catch (e) {}
      arrastrando = true;
      ultimo = [x, y];
      anadir(i);
    });

    marcoNino.addEventListener("pointermove", ev => {
      if (!arrastrando) return;
      ev.preventDefault();
      const [x, y] = coord(ev);
      const antes = ultimo || [x, y];
      ultimo = [x, y];
      for (const i of cruzados(antes[0], antes[1], x, y)) {
        if (!anadir(i)) break;
        if (mio.length >= modelo.length) break;
      }
      if (mio.length === modelo.length) comprobar();
    });

    const soltar = () => {
      if (!arrastrando) return;
      arrastrando = false;
      ultimo = null;
      if (mio.length === modelo.length) comprobar();
    };
    marcoNino.addEventListener("pointerup", soltar);
    marcoNino.addEventListener("pointercancel", soltar);

    function comprobar() {
      if (comparando) return;   // que no se dispare dos veces (toque + puntero)
      comparando = true;
      let ok = false;
      try {
        ok = Logica.atencion_coincide(Uint32Array.from(mio),
                                      Uint32Array.from(modelo));
      } catch (e) { ok = false; }

      if (ok) {
        marcoNino.classList.add("bien");
        const antes = Object.assign({}, progreso);
        let sig = null;
        try {
          sig = JSON.parse(Logica.atencion_avanzar(
            progreso.lado, progreso.nivel, progreso.hechos));
        } catch (e) { sig = null; }
        if (sig) { progreso = sig; guardar(); pintarIndicador(); }
        const subio = !!sig && (sig.nivel !== antes.nivel || sig.lado !== antes.lado);
        setTimeout(() => {
          if (subio) {
            const txt = sig.lado !== antes.lado
              ? "¡Muy bien! Ahora en " + sig.lado + "×" + sig.lado
              : "¡Muy bien! Siguiente dificultad";
            UI.felicitar(raiz, txt);
            Voz.hablar("¡Muy bien!");
            UI.anunciar(txt);
          }
          repartir();
        }, subio ? 1700 : 700);
        return;
      }

      /* fallo: el cuadro parpadea en rojo (mismo keyframes que Formar Frases)
         y a los900 ms se limpia el trazo para reintentar */
      marcoNino.classList.add("mal");
      setTimeout(() => {
        marcoNino.classList.remove("mal");
        mio = [];
        comparando = false;
        pintarTrazo(marcoNino, []);
        tocados(marcoNino, true);
      }, 900);
    }

    function borrar() {
      if (bloqueado || comparando) return;
      mio = [];
      pintarTrazo(marcoNino, []);
      tocados(marcoNino, true);
      marcoNino.classList.remove("bien", "mal");
    }

    repartir();
    return raiz;
  }

  /* ==========================================================================
     SECCIÓN: ABECEDARIO — las letras y su nombre, con micrófono (v0.3.19)
     ---------------------------------------------------------------------------
     Qué hace: las 27 letras (A–Z + Ñ) en tarjetas como las de los pictos: la
     letra grande y debajo su NOMBRE («B · be», «Z · zeta»…) y micrófono para
     practicar la pronunciación del nombre (petición del autor: «microfono que
     valide tanto el nombre como la pronunciacion»; las variantes de cada
     nombre están en VARIANTES: «be» acepta «ve», «ce» acepta «se»…).
     Botón doble arriba: MAYÚSCULAS / minúsculas (se recuerda la elección).
     ======================================================================== */
  const ABECEDARIO = [
    ["A", "a", "a"], ["B", "b", "be"], ["C", "c", "ce"], ["D", "d", "de"],
    ["E", "e", "e"], ["F", "f", "efe"], ["G", "g", "ge"], ["H", "h", "hache"],
    ["I", "i", "i"], ["J", "j", "jota"], ["K", "k", "ka"], ["L", "l", "ele"],
    ["M", "m", "eme"], ["N", "n", "ene"], ["Ñ", "ñ", "eñe"], ["O", "o", "o"],
    ["P", "p", "pe"], ["Q", "q", "cu"], ["R", "r", "erre"], ["S", "s", "ese"],
    ["T", "t", "te"], ["U", "u", "u"], ["V", "v", "uve"], ["W", "w", "uve doble"],
    ["X", "x", "equis"], ["Y", "y", "ye"], ["Z", "z", "zeta"]
  ];

  function abecedario(ctx) {
    const raiz = document.createElement("section");
    raiz.className = "pantalla pantalla-abecedario";

    let mayus = true;
    try { mayus = localStorage.getItem("pictoamigos.abecedarioMayus") !== "0"; } catch (e) {}

    const barra = document.createElement("div");
    barra.className = "opciones-juego";
    const fila = document.createElement("div");
    fila.className = "fila-opcion-juego";
    const et = document.createElement("span");
    et.className = "etiqueta-opcion";
    et.textContent = "Letras";
    fila.append(et, crearSegmentos([["1", "ABC"], ["0", "abc"]], mayus ? "1" : "0", v => {
      mayus = v === "1";
      try { localStorage.setItem("pictoamigos.abecedarioMayus", mayus ? "1" : "0"); } catch (e) {}
      pintar();
    }));
    barra.appendChild(fila);
    raiz.appendChild(barra);

    const rejilla = document.createElement("div");
    rejilla.className = "rejilla-abc";
    raiz.appendChild(rejilla);

    const puedePracticar = !!(window.Mic && Mic.activo());

    function pintar() {
      rejilla.innerHTML = "";
      ABECEDARIO.forEach(([MAY, min, nombre]) => {
        const envoltura = document.createElement("div");
        envoltura.className = "envoltura-tarjeta";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tarjeta-letra";
        b.setAttribute("aria-label", "Letra " + (mayus ? MAY : min) + ", " + nombre);
        const letra = document.createElement("span");
        letra.className = "letra-grande";
        letra.textContent = mayus ? MAY : min;
        const nom = document.createElement("span");
        nom.className = "etiqueta";
        nom.textContent = nombre;
        b.append(letra, nom);
        b.addEventListener("click", () => {
          Voz.hablar(nombre);
          UI.anunciar(nombre);
        });
        envoltura.appendChild(b);
        if (puedePracticar) envoltura.appendChild(UI.botonMic(nombre, practicar));
        rejilla.appendChild(envoltura);
      });
    }
    pintar();
    return raiz;
  }

  return { home, nivel, frases, catalogo, pizarra, imprimir, ajustes, creditos,
           herramientas, agendas, emociones, memorama, puzzle, letras, atencion,
           abecedario };
})();

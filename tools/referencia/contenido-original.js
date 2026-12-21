/* ============================================================================
   SECCIÓN: NIVEL-DE-CONTENIDO  (js/contenido.js)
   ---------------------------------------------------------------------------
   Qué controla: las PREFERENCIAS que se guardan en el dispositivo:
     1) CUÁNTO contenido enseña la app (el ajuste triple de Ajustes:
        «Contenido: Básico · Medio · Avanzado»). Por defecto: Básico.
     2) MODO DE USO (Alumno · Docente): lo cambia un adulto en Ajustes. En
        Docente el HOME enseña el filtro por Campos Formativos de la SEP.
     3) DENSIDAD de las tarjetas del nivel (automática o1/2/3 por fila):
        para aulas con baja visión o dificultad motriz.
     Las tres van juntas aquí porque son el único sitio que ya escribe en
     localStorage (así no hay que tocar index.html, sw.js ni preparar-dist).

     Básico    -> el contenido de siempre: los niveles de js/data/niveles.js
                  (y los del cuerpo si un adulto los activó). Nada más.
     Medio     -> añade los niveles nuevos de js/data/niveles-medio.js y las
                  ~2 000 palabras más útiles del catálogo de ARASAAC
                  (window.PICTOS_MEDIO), todas con su audio incluido.
     Avanzado  -> añade además el buscador del catálogo completo
                  (window.CATALOGO, las ~7 200 palabras restantes). El paquete
                  del instalador (--nivel completo) lleva dentro su MP3 y su
                  WebP, así que también funcionan sin internet; en un paquete
                  más ligero lo que falte se pide al CDN de ARASAAC (sw.js) y
                  lo dice la voz del dispositivo (js/audio.js).

   API:  Contenido.nivel()            -> "basico" | "medio" | "avanzado"
         Contenido.establecer(id)     -> cambia y guarda
         Contenido.opciones()         -> [{id, nombre, nota}]  (para Ajustes)
         Contenido.nivelesExtra()     -> niveles que se añaden al HOME
         Contenido.conBuscador()      -> true si el buscador está disponible
         Contenido.idDe(palabra)      -> ID de pictograma o null (en cualquier nivel)
         Contenido.buscar(texto, máx) -> [{palabra, id}] del vocabulario accesible
         Contenido.resumen()          -> texto para enseñar en Ajustes
         Contenido.modo()             -> "alumno" | "docente"
         Contenido.establecerModo(id) -> cambia y guarda
         Contenido.densidad()         -> "auto" | "1" | "2" | "3"
         Contenido.establecerDensidad(id) -> cambia y guarda
   Reglas (no romper):
     - Básico tiene que seguir funcionando exactamente con los mismos ficheros
       de antes: si algo falla al cargar los datos nuevos, la app sigue igual.
     - Un niño no puede bajar a Básico por accidente desde el propio tablero:
       solo se cambia en Ajustes (igual que el resto de ajustes).
   ========================================================================== */
window.Contenido = (function () {

  const CLAVE = "pictoamigos.contenido";
  const OPCIONES = [
    {
      id: "basico",
      nombre: "Básico",
      nota: "El contenido de siempre: los niveles que ya trae la app, con su voz incluida."
    },
    {
      id: "medio",
      nombre: "Medio",
      nota: "Añade niveles nuevos con las palabras más útiles de ARASAAC. También suenan con la voz de la app."
    },
    {
      id: "avanzado",
      nombre: "Avanzado",
      nota: "Añade un buscador con el resto del catálogo de ARASAAC. Su voz y su pictograma van incluidos en la app."
    }
  ];

  let actual = "basico";
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && OPCIONES.some(o => o.id === guardado)) actual = guardado;
  } catch (e) { /* sin almacenamiento: se queda en Básico */ }

  function guardar() {
    try { localStorage.setItem(CLAVE, actual); } catch (e) {}
  }

  function nivel() { return actual; }
  function opciones() { return OPCIONES.slice(); }

  function establecer(id) {
    if (!OPCIONES.some(o => o.id === id)) return false;
    actual = id;
    guardar();
    return true;
  }

  /** Los datos nuevos pueden no estar cargados (fichero ausente): no romper nada. */
  function hayMedio() { return !!(window.PICTOS_MEDIO || window.NIVELES_MEDIO); }
  function hayCatalogo() { return !!window.CATALOGO; }

  function conBuscador() {
    return actual === "avanzado" && (hayCatalogo() || hayMedio());
  }

  /** Niveles que se suman al HOME según el ajuste elegido. */
  function nivelesExtra() {
    if (actual === "basico" || !window.NIVELES_MEDIO) return [];
    const lista = window.NIVELES_MEDIO.slice();
    // Avanzado añade los suyos (se fusionan con los de siempre en
    // nivelesFusionados: "Comunicación" sigue siendo UNA tarjeta).
    if (actual === "avanzado" && window.NIVELES_AVANZADO) {
      return lista.concat(window.NIVELES_AVANZADO);
    }
    return lista;
  }

  /** Vocabulario accesible ahora mismo (para el buscador y para dar IDs). */
  function mapas() {
    const lista = [window.PICTOS];
    if (actual !== "basico" && window.PICTOS_MEDIO) lista.push(window.PICTOS_MEDIO);
    if (actual === "avanzado" && window.CATALOGO) lista.push(window.CATALOGO);
    return lista.filter(Boolean);
  }

  /* Palabras a las que ARASAAC les asigna un dibujo que NO significa esa
     palabra. Ejemplo: "los" -> id8477, que es una figura con la marca de
     PLURAL (un "+"), no el artículo. Se devuelven sin id para que la tarjeta
     salga SOLO con texto en vez de enseñar un símbolo que no comunica nada. */
  const SIN_PICTO = ["los"];

  function idDe(palabra) {
    if (!palabra) return null;
    if (SIN_PICTO.indexOf(palabra) !== -1) return null;
    const lista = [window.PICTOS];
    if (window.PICTOS_MEDIO) lista.push(window.PICTOS_MEDIO);
    if (window.CATALOGO) lista.push(window.CATALOGO);
    for (const m of lista) {
      const id = m && m[palabra];
      if (id) return id;
    }
    return null;
  }

  /* Buscador: coincide por principio de palabra (sin tildes, sin mayúsculas).
     Con ~14 000 entradas basta un recorrido directo: es más simple que mantener
     un índice y solo se usa cuando alguien escribe en la caja de búsqueda.     */
  function sinTilde(t) {
    return String(t).toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();   // sin tildes
  }

  let cacheBuscable = null, cacheMarca = "";
  function vocabulario() {
    // La lista depende del nivel elegido: se vuelve a hacer solo cuando cambia.
    const marca = nivel() + ":" + mapas().length;
    if (cacheMarca !== marca) {
      cacheBuscable = [];
      for (const m of mapas()) {
        for (const p of Object.keys(m)) cacheBuscable.push([sinTilde(p), p]);
      }
      cacheMarca = marca;
    }
    return cacheBuscable;
  }

  function buscar(texto, max) {
    const q = sinTilde(texto || "");
    if (q.length < 2) return [];
    const tope = max || 60;
    const encontrados = [];
    for (const [clave, palabra] of vocabulario()) {
      if (clave.indexOf(q) !== 0) continue;
      encontrados.push({ palabra, id: idDe(palabra) });
      if (encontrados.length >= tope) break;
    }
    return encontrados;
  }

  function contar(mapa) { return mapa ? Object.keys(mapa).length : 0; }

  function resumen() {
    const basico = contar(window.PICTOS);
    const medio = contar(window.PICTOS_MEDIO);
    const avan = contar(window.CATALOGO);
    if (actual === "basico") return `Nivel Básico: ${basico} palabras con su voz incluida.`;
    if (actual === "medio")
      return `Nivel Medio: ${basico + medio} palabras con su voz incluida ` +
             `(${basico} de siempre + ${medio} nuevas) y ${(window.NIVELES_MEDIO || []).length} niveles nuevos.`;
    return `Nivel Avanzado: ${basico + medio + avan} palabras, todas con su voz incluida. ` +
           "Solo se descargan las imágenes del catálogo que no vengan en el paquete.";
  }

  /* ======================================================================
     SECCIÓN: MODO-DE-USO  (dentro de NIVEL-DE-CONTENIDO)
     Alumno (por defecto) = el HOME tal y como lo ve el niño.
     Docente              = además muestra el filtro por Campos Formativos
                            de la SEP. Se cambia en Ajustes y pide la puerta
                            de adulto (js/ui.js: UI.puertaAdulto).
     ==================================================================== */
  const CLAVE_MODO = "pictoamigos.modo";
  const MODO_ACTUAL = ["alumno", "docente"];
  let modo = "alumno";
  try {
    const g = localStorage.getItem(CLAVE_MODO);
    if (g && MODO_ACTUAL.indexOf(g) >= 0) modo = g;
  } catch (e) { /* sin almacenamiento: Alumno */ }

  function modoActual() { return modo; }
  function establecerModo(m) {
    if (MODO_ACTUAL.indexOf(m) < 0) return false;
    modo = m;
    try { localStorage.setItem(CLAVE_MODO, m); } catch (e) {}
    return true;
  }

  /* ======================================================================
     SECCIÓN: DENSIDAD-DE-TARJETAS  (dentro de NIVEL-DE-CONTENIDO)
     Cuántos pictogramas por fila en la rejilla de un nivel. "auto" deja el
     comportamiento de siempre (se adapta al ancho).1/2/3 son tarjetas
     GRANDES para quien necesita poco a la vez (baja visión, motricidad).
     ==================================================================== */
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

  return { nivel, establecer, opciones, nivelesExtra, conBuscador, idDe, buscar,
           resumen, hayMedio, hayCatalogo, vocabulario,
           modo: modoActual, establecerModo,
           densidad: densidadActual, establecerDensidad,
           /* útil para pruebas y para el service worker */ CLAVE };
})();

# 📖 DOCUMENTACIÓN DE PictoAmigos

> **Para humanos y para IAs.** Este documento es el **índice de secciones** de la app.
> Cada sección tiene un **NOMBRE PROPIO** para que puedas dar indicaciones precisas,
> por ejemplo: *«En la sección **DATOS-NIVELES** añade el nivel "Mascotas"»*.

---

## Cómo pedir un cambio (plantilla)

Copia y pega esta plantilla en cualquier IA:

```
Proyecto: PictoAmigos (app de pictogramas para niños autistas)
Documentación: lee /docs/DOCUMENTACION.md

CAMBIOS PEDIDOS:
1. [NOMBRE DE SECCIÓN] → qué cambiar, añadir o quitar.
2. ...

REGLAS A RESPETAR:
- No romper: tarjetas con esquinas redondeadas, sonido al tocar cada pictograma,
  fondos claros y simples, sin parpadeos ni colores chillones.
- Si tocas un fichero con caché (sw.js), subir CACHE_VERSION.
- No editar imágenes de ARASAAC; solo sus IDs.
```

---

## 🗂 Mapa de secciones

| NOMBRE DE SECCIÓN | Fichero | Qué controla |
|---|---|---|
| **NÚCLEO-HTML** | `index.html` | Estructura base: cabecera, área de pantalla, avisos y orden de los `<script>`. |
| **SISTEMA-DISEÑO** | `css/styles.css` | Todo el aspecto visual: colores, tarjetas redondeadas, tipografía, animaciones, móvil/tablet/PC, accesibilidad. |
| **DATOS-PICTOGRAMAS** | `js/data/pictos.js` | Relación `palabra → ID de pictograma ARASAAC` del nivel **Básico** (160 palabras, todas verificadas; en runtime `cuerpo.js` le suma sus 65 → 225). |
| **DATOS-NIVELES** | `js/data/niveles.js` | Los niveles del HOME (Familia, Necesidades, Colores, Formas, Números, Animales, Comidas, Emociones, Ropa, Escuela) y sus palabras. Al final, **CAMPOS-FORMATIVOS-SEP**: los4 campos de la NEM y el mapa `CAMPO_DE_NIVEL` (nivel → campo), solo para el Modo Docente. |
| **NIVEL-DE-CONTENIDO** | `js/contenido.js` | Ajuste triple **Básico · Medio · Avanzado** (por defecto Básico, guardado en el dispositivo): cuántas palabras enseña la app, qué niveles extra añade al HOME y si enseña el buscador del catálogo. |
| **DATOS-MEDIO** | `js/data/niveles-medio.js` | Vocabulario del nivel **Medio**: `PICTOS_MEDIO` (1 783 palabra→ID) y `NIVELES_MEDIO` (10 niveles nuevos del HOME). Lo genera `tools/niveles-arasaac.py`; **no editar a mano**. |
| **DATOS-CATALOGO** | `js/data/catalogo.js` | Vocabulario del nivel **Avanzado**: `CATALOGO` (11 473 palabra→ID, con sinónimos) para el buscador. Lo genera `tools/niveles-arasaac.py`; **no editar a mano**. |
| **DATOS-FRASES** | `js/data/frases.js` | Las 12 frases de 3–4 palabras de la sección «Formar Frases». |
| **DATOS-CUERPO-Y-SEGURIDAD** | `js/data/cuerpo.js` | ⚠ **Sección restringida, desactivada por defecto**: Mi cuerpo · Higiene · Público y privado · Límites y seguridad · Pubertad. |
| **DATOS-AGENDAS-Y-CALMA** | `js/data/agendas.js` | Fase C: `AGENDAS_PLANTILLA` (5 rutinas de ejemplo de «Primero – Después», todas con palabras de `PICTOS` para que tengan imagen y fonemas/voz en **cualquier** paquete) y `EMOCIONES`: `palabras` (las9), `respira` (las6 que piden pausa de respiración), **`estrategias`** (tabla POR EMOCIÓN con4 estrategias cada una —o3 en «cansado»—) y `calma` (las5 de respaldo si a una emoción le falta la suya). **Origen de la tabla: marcos reconocidos adaptados al vocabulario Básico** — Zones of Regulation (zona azul/amarilla/verde), apoyos de calma del ámbito TEA (abrazo, contarle a un adulto, ayuda) y la ESE de preescolar—; **NO es una lista de la SEP** (verificado: la SEP no publica una por emoción; su «ABC de las emociones» es para14-18 años). Lo único SEP y verificado sigue siendo el FILTRO-SEP. Todas las palabras tienen picto y fonemas en el Básico. Solo datos, sin lógica. Las agendas del adulto NO viven aquí: van en `localStorage` (`pictoamigos.agendas`). |
| **SONIDOS-LOCALES** | `js/data/sonidos.js` | Mapa `texto → audio pregrabado`. **VACÍO desde la Fase E3**: la voz de la app es el modelo local KittenTTS2 (`js/data/fonemas.js` + `voz.rs` / `js/voz-worker.js`) y **no hay audios MP3**. Solo lo rellenaría la Fase E2 (excepciones), **APLAZADA** (21/12/2026); no editar a mano. |
| **GENERADOR-DE-AUDIOS** | `tools/generar-audios.py` | **Herramienta DORMIDA desde la E3**: NO es la voz actual de la app; generaba los MP3 históricos con Piper/Kokoro/espeak-ng y verifica con Vosk. Solo se retomaría si se decidiera la Fase E2 (excepciones pregrabadas, hoy aplazada). Ver cabecera del script. |
| **CORRECCIONES-DE-VOZ** | `tools/pronunciacion.json` | Correcciones históricas de grafía/velocidad para la herramienta de audios (dormida). No lo usa la voz local actual. |
| **AUDIOS-NUEVOS** | `tools/audios-nuevos.txt` | Cola histórica de palabras sin MP3 que generaba `tools/niveles-arasaac.py`; sin uso desde la E3 (la voz local usa `fonemas.js`). |
| **VOZ-LOCAL-KITTEN** | `js/audio.js` + `src-tauri/src/voz.rs` + `js/voz-worker.js` | **Voz de la app (Fase E; desde la E3)**: modelo local **KittenTTS2** (ONNX int4 + estilo Sofia, ~9,4 MB embebido en el binario de Tauri). `Voz.hablar()`: en la app (`ES_TAURI`) usa `hablarKitten()` salvo modo `sistema` explícito; en la web usa KittenTTS2 en WASM (`js/voz-worker.js`, ~23 MB la primera vez, en caché) si el modo es `kitten` o si `auto` no encuentra voz en español. En la app llama al comando Tauri **`sintetizar(chunks, velocidad, recortar)`** (sesión ONNX en Rust) y reproduce el WAV en el mismo `<audio>`. Reserva: en web/Android si falla cae a la voz del sistema; en escritorio no se llama a `speechSynthesis` (WebKitGTK se bloquea) y se avisa. Ajustes → Origen de la voz: en la app, «Voz local» (defecto) o «Voz del dispositivo»; en la web, Automática / Voz local / Voz del dispositivo (Voz local solo si `Voz.soportaLocal`). **Sin MP3** (`sonidos.js` vacío desde E3). **Postproceso (SECCIÓN: VOZ-POSTPROCESO)**: el recorte NO usa ya `durations`; `limite_habla()` **mide la energía** (ventanas de2,5 ms, umbral **0,0001** = 0,01 % del pico (v0.3.26; antes 0,0005 = 0,05 % en v0.3.15), dos seguidas, deja30 ms de respiro `MARGEN`); la cola se mide igual; `normalizar()` sube a **−15,5 dB** (referencia histórica de los MP3 de Piper, que ya no se usan) con limitador suave (`tanh` >0,6, techo0,891 = −1 dBFS). **`js/voz-worker.js` es el ESPEJO EXACTO** de `voz.rs` (mismas constantes): si cambia una, cambian las dos. **v0.3.27 — PORTADORES**: las letras y palabras de una sílaba se sintetizan dentro de una frase portadora («la letra... X» / «dime... X»). Si el texto está en `window.PORTADORES`, `audio.js` pasa `recortar: true`; `recorte_portador` (Rust) y `recortePortador` (worker, espejo) dejan solo el último bloque de habla tras la pausa: umbral **1 %** del pico (con 4 % se comía la fricativa /x/ de «ge» y sonaba «que»), hueco **45 ms** (18 ventanas de 2,5 ms), margen 30 ms y fades 4 ms. Para palabras el portador lleva **puntos suspensivos** («dime... X»): la coma de «dime, X» dejaba una pausa débil y el corte incluía «dime». **Sin audios pregrabados** (la Fase E2 sigue aplazada). |
| **LOGICA-WASM** | `logica/` + `wasm/` + `js/wasm/` + `js/contenido.js` | **Fase R1 del port a Rust** (el objetivo: una sola implementación para la app y la web, que no tiene Rust). `logica/` es un crate puro (sin Tauri) con la lógica de `contenido.js` (niveles, `idDe`, buscador, resumen) y del comparador de `mic.js` (normalizar, Levenshtein, muletillas, variantes, umbrales); **las pruebas de paridad** `logica/tests/paridad.rs` lo comparan contra `golden.json`, que genera `tools/paridad.mjs` ejecutando el JS REAL. `wasm/` es el puente wasm-bindgen (493 KB, con los datos dentro) y `js/contenido.js` quedó como adaptador delgado: conserva SOLO el estado de localStorage y delega el resto; `main.js` espera `Contenido.iniciar()` antes del primer render. `tools/build-wasm.sh` lo regenera; la CI lo comprueba. Ojo: `u64` en wasm-bindgen es **BigInt** → `id_de` devuelve `u32`. |
| **RENDIMIENTO-Y-FLUJO** | `js/main.js` + `js/audio.js` + `js/mic.js` | Lo que pidió el autor para que «el primer clic funcione ya». **(1) PRECARGA-VOZ**: comando Rust `calentar` (crea la sesión ONNX) y `Voz.calentarMotor()` se lanzan CON LA PANTALLA DE CARGA visible, y `iniciarCarga()` no se esconde hasta que lleguen imágenes + motor (tope3 s); en la web calenta el worker SOLO si el modo es «Voz local» (si no serían23 MB para nada). **(2) BIENVENIDA**: `FRASES_BIENVENIDA` (11 frases, una al azar) al terminar de cargar — wry trae el autoplay activado, así que suena en Android sin tocar nada; si no hay voz capaz de decirla, se calla en vez de enseñar un aviso. **(3) ANTI-TAP**: un toque repetido en la MISMA palabra mientras la síntesis está en vuelo se ignora (los niños pulsan mucho). **(4) PRECARGA-MIC**: `Mic.precarga()` carga `vosk.js` + modelo (34 MB) + AudioContext en segundo plano si el modelo ya está disponible y hay≥4 GB de RAM; el AudioContext se REUTILIZA en todas las prácticas (crearlo en cada una era parte del «tarda al cambiar de plantilla»). |
| **AUTO-RESERVA-DE-VOZ** | `js/audio.js` (SECCIÓN: AUTO-RESERVA) | Si el navegador NO tiene ninguna voz en español (`getVoices()` vacío: Firefox, Brave, Zen, Linux sin TTS), el modo «Automática» reserva a **nuestra voz local** en vez de quedarse en silencio; y si se eligió «Voz del dispositivo» a secas, se **avisa** con mensaje accionable en vez de llamar a `speak()` a ciegas (que sin voces no hace nada y devolvía `true`). Solo en la web: en la app (ES_TAURI) la voz es el modelo salvo «sistema» explícito. |
| **PRACTICA-DE-VOZ** | `js/mic.js` + `js/screens.js` | Comportamientos que pidió el autor. **BLOQUEO-EN-PRÁCTICA**: mientras el micrófono escucha, `.tarjeta` queda con `pointer-events:none` (la clase la pone `practicar()`; el botón del micrófono es HERMANO y sigue respondiendo) — apagable en Ajustes → «Bloquear los pictogramas mientras practicas» (`cfg.bloquear`, por defecto sí). **SEGUNDO TOQUE**: `Mic.cancelar()` corta la escucha y resuelve con `{cancelado:true}` → ni «¡Muy bien!» ni «¡Otra vez!»; si el toque fue en OTRO picto, se corta el anterior y se practica el nuevo (números de sesión `sesionPractica` para que la promesa vieja no pise el estado nuevo). **CORTE TEMPRANO**: `interimResults=true` y se evalúa cada parcial (tanto en el navegador como en Vosk) → en cuanto ALCANCE el umbral se para, sin esperar los5,2 s (antes había que repetir la palabra hasta3 veces). **«diez»**: Vosk lo transcribe como «y es» → variantes `["10","y es","yes","dies"]` en `VARIANTES` (Rust + referencia congelada, con paridad). |
| **PANTALLA-HERRAMIENTAS** | `index.html` + `js/main.js` + `js/screens.js` | Botón nuevo `#boton-herramientas` (junto a Ajustes, mismo estilo) que abre Pizarra, Primero – Después e Imprimir Pictos. **Se sacaron del HOME** (ahí solo queda lo del niño) y **Pizarra ya no depende del nivel Avanzado**. Imprimir **conserva la puerta de adulto (A × B)**. |
| **MODO-DOCENTE-AUTOMÁTICO** | `js/screens.js` (SECCIÓN: MODO-DOCENTE) | Al activar el modo Docente (tras su puerta) se encienden SOLO: nivel de contenido «Avanzado», Autocuidado y Temas sensibles — sin ir a por cada interruptor. **Nada se apaga solo**: el adulto los desactiva a mano. Se repinta Ajustes en el siguiente frame para que los interruptores y el selector de nivel enseñen el estado real. |
| **MAQUETA-AP AISADA** | `css/styles.css` (bloque `@media (max-height:520px) and (orientation:landscape)`) | Lo que pidió el autor al girar el móvil. **Formar Frases**: la escena pasa a la IZQUIERDA (46 %) y a la derecha quedan contador, huecos, opciones y **los botones abajo** (rejilla de4 filas: `auto auto minmax(0,1fr) auto` con `height:100%` — sin altura definida las filas se quedan con el tamaño del contenido y la escena medía414 px en390 de alto). **Rejillas**: tarjetas encogidas (imagen72 px, etiqueta14 px, micrófono32 px) para que entre **una fila COMPLETA y un poco de la siguiente** (medido:2,05 filas visibles en844×390; antes se cortaban). |
| **ETIQUETA-AJUSTADA** | `js/ui.js` → `ajustarEtiqueta()` | Si el texto no cabe en **una línea**, se baja la fuente (mínimo12 px) en vez de hacer dos: con dos, esa tarjeta alzaba SU fila y las demás quedaban más bajas («Familia» y «Necesidades» más pequeños que «Comunicación»). La medición va **diferida (rAF)** — hecha en el momento, el ancho aún no era el definitivo y bajaba todo al mínimo — y se repite con `ResizeObserver` **solo si cambia el ancho** (si no, bucle: «ResizeObserver loop completed…»). El CSS pone `width:100%` en la etiqueta (si no, al ser ítem flex con `align-items:center` medía contra su propio ancho) + `nowrap/ellipsis` como red de seguridad, y la reserva de altura es **fija en px** (46 px): en `em` cada tarjeta reservaría una altura distinta al reducir la fuente. |
| **PROPORCIÓN-DE-TARJETAS** | `css/styles.css` | Medido con iframes a390/800/1280 px: la tarjeta pasaba de165×227 (0,73) a235×247 (0,95) — «unos estirados, otros aplastados». Arreglo: **tope en la REJILLA** (`max-width:900px` + celdas `1fr`, mínimo160 desde768 px) y **dos líneas de etiqueta reservadas** (`.tarjeta-nivel/.tarjeta-pictograma .etiqueta {min-height:2.4em}`) — antes «Formar Frases» alzaba SU fila y el resto del HOME quedaba23 px más bajo (206 vs183). Resultado: **0,62 / 0,64 / 0,66** en las3 pantallas (desviación del31 % al6 %) y HOME a una sola altura. OJO: no sirve `minmax(148px,180px)` (ver AGENTS). **v0.3.26**: la media query ≤380 px usa `repeat(2, minmax(0,1fr))` + `.tarjeta-nivel { min-width:0 }`; con `repeat(2,1fr)` las pistas crecían por el min-content y el HOME desbordaba a 360 px (medido: `#vista` scrollW 368 > 345). Ahora 0 desbordes a 360/390; Abecedario en vertical 2 columnas (7 en apaisado 844×390) sin scroll horizontal. |
| **VOZ-DECISIONES-RUST** | `logica/src/voz.rs` + `wasm/` + `js/audio.js` | **Fase R4**: la parte **pura** de la cadena de voz vive en Rust y sale por el MISMO wasm. `fichero_de()`/`hay_local()` (decisión de MP3 heredada de R4; con `SONIDOS` vacío desde E3 siempre manda la voz local; se conserva para la Fase E2 aplazada y la reserva web) y `preparar_secuencia()` (troceado de `hablarSecuencia`: recorta, quita vacías y **omite cada palabra si la siguiente empieza por ella**, evitando «dolor dolor de pecho» sin partir «el»/«un» por el mínimo de4 letras). **La reproducción se queda en JS** (`<audio>`, speechSynthesis, timers de la secuencia): son APIs del navegador. `main.js` espera `Contenido.iniciar()` **antes** de programar nada que hable. Pruebas propias en `logica/tests/voz.rs` (4, con datos sintéticos). |
| **IMPRESION-ANDROID** | `ImprimirPlugin.kt` + `build.rs` + `lib.rs` | Issue #3 resuelto con impresión **NATIVA**: en Android `window.print()` es un no-op (wry lo deja vacío), así que el botón **«Imprimir ahora»** genera el PDF (jsPDF, `soloBytes`) y se lo pasa al plugin Kotlin `ImprimirPlugin` → `PrintManager.print(...)` con un `PrintDocumentAdapter` que vuelca los bytes tal cual → el **sistema** abre SU diálogo (impresora o «Guardar como PDF»). El plugin es **inline**: se declara en `build.rs` con `InlinedPlugin::commands(&["pdf"])` (si no, el ACL de Tauri rechaza `plugin:imprimir|pdf`), se registra en `lib.rs` con `register_android_plugin("com.franciscojavier.pictoamigos", "ImprimirPlugin")` y su permiso `imprimir:default` va en `capabilities/default.json`. Ojo: el build de release usa R8 (`optimization.enable`), así que `gen/android/app/pictoamigos.pro` tiene la regla `-keep` (si no, R8 borra la clase por reflexión y el fallo solo saldría en el teléfono). |
| **VOZ-LOCAL-WEB-WORKER** | `js/voz-worker.js` + `js/vendor/onnxruntime/` | **E3-web**: el MISMO KittenTTS2 int4 sintetizando **en WASM dentro del navegador**, para los navegadores sin voz o muy robóticos (Firefox, Brave, Zen…). Es un **module worker** (`new Worker(..., {type:"module"})`) que hace `import()` de `ort.wasm.min.mjs` (**build solo WASM,14 MB** — ojo: `ort.min.js` usa la variante **jsep** de28 MB, que es para WebGPU y aquí no se usa), trae `modelos/kitten-tts/*.onnx` + `sofia-style.bin` y los fonemas, y devuelve un **WAV mono16/24 kHz** (réplica de `voz.rs::wav16`) por `postMessage` con el buffer transferido. Protocolo: `{tipo:"calentar"|"sintetizar", …}` → `{tipo:"listo"|"audio"|"error"}`. `js/audio.js` lo usa solo si `cfg.modo === "kitten"` y `!ES_TAURI` (en la app manda Rust); si falla, reserva a la cadena de siempre. **NO va en los paquetes** (lo quita `preparar-dist`): la web sirve la raíz del repo, no `dist/`. |
| **GENERADOR-DE-FONEMAS** | `tools/fonemas.py` | Fase **E1a**: escribe `js/data/fonemas.js` (**GENERADO**, no editar) con los tokens de fonemas de KittenTTS2 para los 13.545 textos de los **vocabularios** (pictos, cuerpo, niveles, medio, catálogo, `NOMBRES_ABECEDARIO` y literales). **NO usa `sonidos.js`**: desde la E3 está vacío y usarlo como fuente borraría los fonemas (el script lo protege con un guardián de regresiones). Fonematiza con espeak-ng **es-419** — el default de kittenml es `"es"` (España): **no cambiarlo**, así coincidían con los MP3 históricos de la batería de voces—. Reproduce el contrato exacto de `model.py::_tokens` (`[0] + ids + [10,0]`) y su cabecera documenta TODO el contrato para el puerto a Rust/WASM (ONNX int4 opset21/ORT≥1.20, estilo `sofia.npy` fila `min(L-1,509)`, recortes por `dur`, fades5 ms, `GAP_S`0,15 s,24 kHz). Regenerar: `uv run --with kittenml python tools/fonemas.py`. Va en todos los paquetes pero **NO en `index.html`**: se carga bajo demanda con la «Voz local» (E1b) **y también en la web** (E3-web, desde el worker). ⚠ El fichero hace `window.FONEMAS = …`: en un worker no hay `window`, por eso `js/voz-worker.js` hace `self.window = self` **antes** de sus `import()` dinámicos (un `import` estático se evaluaría antes que cualquier línea). **v0.3.27**: escribe además `window.PORTADORES = [...]` (169 textos: las 15 letras de `LETRAS_PORTADOR` y 154 palabras de una sílaba del vocabulario según `es_portador()`/`silabas()`, excluyendo siglas, signos, diacríticos extranjeros y letras de dos sílabas). Para esos textos guarda los tokens de la frase portadora (`texto_portador()`), no los del texto aislado; un portador es siempre 1 chunk. La lista es un **array** para no romper a los parsers que leen `window.FONEMAS` hasta la última llave. |
| **GENERADOR-DE-PICTOGRAMAS** | `tools/preparar-pictos.py` | Convierte PNG de pictogramas a WebP sin pérdida (300 px; 500 px solo para FRASES). |
| **DESCARGA-ARASAAC** | `tools/descargar-pictos-arasaac.py` | Descarga el catálogo completo de ARASAAC (recorre los IDs del CDN) y lo deja en WebP (14.079 imágenes; `pictos/` ronda los 137 MB con los 5 pictos de IA y los 10 dedos). |
| **CATALOGO-ARASAAC** | `tools/catalogo-arasaac.py` | Baja los **metadatos** de cada pictograma descargado (palabra, sinónimos, categorías, marca CAA) a `pictos/nombres.jsonl`. Reanudable. |
| **NIVELES-ARASAAC** | `tools/niveles-arasaac.py` | Reparte el catálogo en **Básico / Medio / Avanzado** por relevancia y escribe `niveles-medio.js`, `catalogo.js`, `audios-nuevos.txt` y la auditoría `tools/relevancia.json`. Arregla además las erratas que ARASAAC tiene en el nombre (`CORREGIDOS`, por ID) y tira los nombres que no dicen nada. |
| **REVISIÓN-DE-IMÁGENES** | `tools/revision-cuerpo.py` | Genera la página para que un adulto revise los pictogramas de la sección restringida. |
| **GENERADOR-DE-ESCENAS** | `tools/generar-escenas.py` | Genera la imagen GRANDE de cada frase de **Formar Frases** (`escenas/fXX.webp`) con **ComfyUI + SDXL** y les pone el fondo en blanco puro. El estilo está fijado en la constante `ESTILO` (plano, colores sólidos, trazo grueso, un solo personaje, sin fondo); `NEGETIVO` evita bocetos a lápiz, escenas recargadas y segundo personaje. Uso: `python3 tools/generar-escenas.py` (las que faltan), `--f03` (una), `--todo` (regenerar todas). Requiere ComfyUI con API en `:8188` y `sd_xl_base_1.0.safetensors` en `checkpoints/` (**no se versiona**,6,9 GB fuera del repo). La hoja de revisión es `escenas/todas.html` (los `.html` de `escenas/` **no van al paquete**, lo filtra `preparar-dist`). |
| **GENERADOR-DE-PICTOS-IA** | `tools/generar-pictos-ia.py` | Genera con **ComfyUI + SDXL** (mismo flujo que las escenas, se reutiliza su cliente) los **pictogramas que ARASAAC no tiene**: frijoles, agua de sabor, Día de Muertos, colación y tianguis (5). Salen en `pictos/99000X_300.webp` (300×300, fondo blanco con `a_blanco`). **Ids reservados 990000+**: los de ARASAAC van por debajo de40000, así que no pueden chocar; van en el bloque `PICTOS-GENERADOS-CON-IA` de `js/data/pictos.js`. Uso: `--lista` (qué falta), `--frijoles` (uno), por defecto (los que faltan), `--todo`. Después hay que añadirlos a un nivel y regenerar los fonemas (`uv run --with kittenml python tools/fonemas.py`) para que la voz local los pronuncie. Licencia: Open RAIL++-M, no reclama derechos sobre la salida. «Peinarse» NO es de IA: reutiliza el picto de ARASAAC «peinado» (16331). |
| **PALABRAS-PORTADOR** | `tools/fonemas.py` + `js/audio.js` + `js/voz-worker.js` + `src-tauri/src/voz.rs` | **v0.3.27**: KittenTTS2 pronuncia mal las letras y palabras de UNA sílaba aisladas (alucina una consonante: «a»→«ma», «ka»→«ja», «pe»→«fe»); con una frase portadora y el recorte del último bloque suenan bien. `es_portador()` marca 169 textos (15 letras + 154 palabras de niveles/catálogo/cuerpo/frases; solo letras españolas, sin siglas ni signos; `SIN_PORTADOR` saca «dar» y «diez», que suenan mejor aisladas). `PALABRAS_AJUSTE` corrige fonemas validados de oído: «cruz» → r múltiple doble (se perdía la /ɾ/ y sonaba «cuz»), «tres» → vibrante múltiple (salía «te-res»), «no» → sin acento (sonaba «eno»). `fonemas.js` guarda la frase portadora y `window.PORTADORES`; `audio.js` pasa `recortar` a `sintetizar` (Tauri) y al worker; `voz.rs::recorte_portador` y `voz-worker.js::recortePortador` (espejo) recortan el último bloque (`VENTANA_PORTADOR` 60 muestras, `UMBRAL_PORTADOR` 0,01, `HUECO_PORTADOR` 18 ventanas = 45 ms, `MARGEN_PORTADOR` 30 ms, `FADE_PORTADOR` 4 ms). Pruebas Rust: `recorte_portador_deja_solo_la_letra_ge`, `recorte_portador_deja_solo_la_letra_ce` y `recorte_portador_con_senal_sintetica`. **v0.3.28**: todas las letras usan también puntos suspensivos («la letra... X»): con coma la pausa de «ce» era de 30 ms (el preludio de la /s/ se la comía) y el corte se remontaba a «tra» («tra ce»); con «...» la pausa es de ~240 ms y aguanta 0,8–1,2× (con coma fallaban también ge/be a 1,1–1,2×). **Sin audios pregrabados**. |
| **GENERAR-PICTO-ABECEDARIO** | `tools/generar-picto-abecedario.py` + `pictos/990010_300.webp` | Dibuja el picto propio de la tarjeta **Abecedario** del HOME: tres bloques **A · B · C** de colores (rojo/amarillo/azul) con contorno oscuro, 300×300 y fondo transparente. ARASAAC no tiene un «ABC» característico (se usaba «leer»). El id **990010** está en el bloque `PICTOS-PROPIOS` de `js/data/pictos.js` como `"abecedario": 990010` y la tarjeta del HOME usa `icono: "abecedario"`; `preparar-dist` lo copia porque `ids_basicos` lee los ids de `pictos.js`. |
| **EMPACADO-TAURI** | `src-tauri/` + `tools/picto-tools/src/bin/preparar-dist.rs` | Versión de escritorio/móvil (Tauri v2) que no depende de un navegador. `preparar-dist --nivel` elige qué contenido va dentro; `tauri.conf.json` fija **`--nivel completo`** (catálogo ARASAAC entero: 14.096 imágenes y voz local KittenTTS2 embebida en el binario; sin MP3 desde E3). |
| **ACTUALIZADOR** | `tools/picto-tools/src/bin/generar-actualizador.rs` + job `actualizador` de `build.yml` + `plugins.updater` de `tauri.conf.json` | SECCIÓN: **UPDATER**. El botón «Actualizar ahora» de Ajustes es **real en escritorio**: `plugin:updater|check` mira `https://raw.githubusercontent.com/…/actualizaciones/latest.json` (manifiesto firmado que publica la CI en esa rama; la rama no dispara CI porque el workflow solo escucha `main`), y si hay versión más nueva se llama a `download_and_install` (baja el instalador, verifica la **firma minisign** con el `.pub` de `tauri.conf`) y a `plugin:process|restart`. **Android no puede** (`tauri-plugin-updater` no soporta móvil) → ahí el botón abre el repositorio; en la web, igual. El manifiesto lleva una entrada **por `bundle_type`** (`linux-x86_64-appimage`/`-deb`/`-rpm`, `windows-x86_64-nsis`/`-msi`, `darwin-aarch64-app`) para que cada usuario reciba el instalador que le corresponde. Firma: `createUpdaterArtifacts: true` en `bundle` + secretos `TAURI_SIGNING_PRIVATE_KEY(+_PASSWORD)` (la clave vive en `~/.tauri/pictoamigos.key`, **jamás en git**); sin ellos `tauri build` no escribe los `.sig` y no hay actualización. |
| **MOTOR-DE-VOZ** | `js/audio.js` | Todo el sonido: síntesis de voz local **KittenTTS2** en la app (Rust/ONNX, por defecto) y opcional en la web (WASM, «Voz local»), voz del dispositivo (Web Speech API), campanita, velocidad y desbloqueo de audio. **No usa MP3**: `js/data/sonidos.js` está vacío desde la E3. En escritorio no se usa la voz del sistema salvo que se elija explícitamente (WebKitGTK puede bloquearse). |
| **COMPONENTES-UI** | `js/ui.js` | Tarjetas, botones, imágenes con respaldo, avisos, vibración (`UI.vibrar()`) y barajado. |
| **PANTALLAS** | `js/screens.js` | Contenido y lógica de las pantallas: home, nivel, frases, catalogo, pizarra, imprimir, agendas, emociones, herramientas, memorama, puzzle, letras, atencion, abecedario, ajustes y creditos (ver subsecciones abajo). |
| **PANTALLA-PIZARRA** | `js/screens.js` + `js/data/predictivo.js` | Sección **Pizarra** (en Herramientas; ya no depende del nivel Avanzado): el niño arma sus propias frases. Cuadrícula de huecos con un recuadro **«+»** que añade más (máx. 10), **carrusel predictivo** abajo (al colocar una palabra salen primero las que suelen venir después: `PREDICTIVO` + bigramas de `DATOS-FRASES`), **botón verde «Escuchar»** que lee la secuencia, **✕** o arrastrar fuera para devolver el picto al carrusel, y **«Limpiar»** en la esquina. **Gestos (v0.3.19)**: el carrusel se desliza con el dedo en horizontal (scrollLeft manual); un picto se arrastra solo con **pulsación larga** (~500 ms, tolerancia10 px) o **deslizándolo hacia arriba** (umbral28 px); ver PIZARRA-GESTOS. Se guarda en `localStorage` (`pictoamigos.pizarra`) → **solo en el dispositivo** (la versión web no envía nada: promesa de no recolección de datos). |
| **PANTALLA-IMPRIMIR** | `js/screens.js` | Sección **Imprimir Pictos**: herramienta de **adulto** con **puerta de adulto** y visible en **cualquier nivel** (Básico/Medio/Avanzado). Cabecera de **4 botones** (2×3 · 3×4 · 4×6 + lupa); al elegir el tipo se dibuja la **cuadrícula vacía**. La lupa abre una **ventana flotante** con buscador y contador **«N de M»**: tocar un picto alterna **✅** (al cambiar de búsqueda sigue marcado) y, si la hoja está llena, ese picto **vibra** y se pone rojo. **«Aceptar» siempre habilitado** aunque no se llene; al volver se ve la hoja rellena y el botón **«Imprimir ahora»**. Imprime **hoja Carta** con la **cita de ARASAAC al pie** (`@page` + `position:fixed`, en todas las páginas: obligatorio por CC BY-NC-SA). Claves de la impresión: filas `minmax(0,1fr)` y picto **posicionado**, por eso **no se recortan ni cambian de tamaño** aunque las imágenes carguen tarde; margen de4 mm dentro de cada celda. Botón **«Exportar PDF»** (SECCIÓN: **EXPORTAR-PDF**, Fase F): genera la MISMA hoja como PDF (jsPDF MIT,357 KB en `js/vendor/`, cargado **bajo demanda**; las WebP se pasan a JPEG en canvas con fondo blanco, con reserva al CDN de ARASAAC) y lo entrega **por plataforma**: en la **app empaquetada** abre el **«Guardar como…» nativo** (SECCIÓN citada abajo) y escribe el fichero con `plugin:fs|write_file` — en Android el selector entrega un `content://` que fs resuelve con el SAF — y aparece **«Abrir PDF»** (escritorio, `plugin:opener|open_path`); en la **web** usa `navigator.share` y, si no, `<a download>`. Motivo: en el WebView de la app el `<a download>` de un blob **no hace nada** (el autor: «PDF guardado: undefined»). **Tamaño de papel (SECCIÓN: PAPEL)**: Carta (por defecto, México) o A4, elegible con el selector de la fila de acciones y guardado en `pictoamigos.papel`. El cambio afecta a TRES sitios: la regla `@page` (se **inyecta** desde JS con `<style id="estilo-papel">` — `@page` no admite variables, y como va al final de `<head>` gana en la cascada sobre la de `styles.css`), la proporción de la hoja en pantalla (`--papel-ratio`) y el PDF (`format: "letter"|"A4"` con su W/H y altura de cuadrícula:250 mm en Carta,271 en A4). Verificado por el `MediaBox` del PDF: 612×792 pt (Carta) y595×842 pt (A4). `raiz.exportarPdf({guardar:false})` devuelve métricas para tests; el flujo completo está probado con `window.__TAURI_INTERNALS__.invoke` simulado. Acepta **`agendaId`** (SECCIÓN: **IMPRIMIR-AGENDAS**): llega de la vista de una agenda, se precargan sus pasos **en orden** con el tipo **3×4** (12 huecos ≥ los8 pasos máximos) y se limpia el estado al leerlo para que el HOME no arrastre nada. |
| **PANTALLA-AGENDAS** | `js/screens.js` + `js/data/agendas.js` | Sección **Primero – Después** (FASE C): agendas visuales. **LISTA** con las plantillas + las creadas (contador «N agendas»); **VISTA** con los pasos en orden —el primero etiquetado «Primero» y el resto «Después»—: tocar un paso lo **pronuncia**, si es el que toca se marca ✓ y si no sale una burbuja suave «Primero va «X»» (sin castigos); «Escuchar todo» usa `Voz.hablarSecuencia`, y al terminar: `Voz.sonidoExito` + felicitación. Botón **«Imprimir»** → manda los pasos a PANTALLA-IMPRIMIR (**IMPRIMIR-AGENDAS**), que los recibe precargados tras su puerta. **EDITOR** detrás de puerta de adulto: crear, editar o borrar agendas (también las de fábrica: se guarda una copia con el mismo id que gana a la plantilla; botón **↺** para restaurar), con nombre, buscador `Contenido.buscar()` y pasos con **↑ ↓ ✕** (2–8 pasos, sin duplicados). En vertical los pasos van en rejilla de2 columnas y el nombre de la tarjeta admite hasta4 líneas (ver AGENDAS-EDITABLES). El niño **solo SIGUE** la rutina establecida (es agenda visual de apoyo, no un ejercicio de ordenar; así lo decidió el autor). Se guarda en `localStorage` (`pictoamigos.agendas`) y lo que va cumpliendo en `pictoamigos.agendas-progreso` (`{id: {fecha, hechos}}`): si cierra la app a mitad, **al volver sigue donde estaba**; al cambiar de día se empieza de cero (las rutinas son diarias) y «Reiniciar» lo borra. **Solo en el dispositivo**. |
| **PANTALLA-EMOCIONES** | `js/screens.js` + `js/data/agendas.js` | Sección **¿Cómo me siento?** (FASE C, módulo de autorregulación; NO confundir con el nivel de vocabulario «Emociones»). **1)** rejilla con las9 emociones de `EMOCIONES.palabras` (mismos pictos y voz que el nivel). **2)** al elegir: la tarjeta en grande + estrategias de la EMOCIÓN ELEGIDA (`EMOCIONES.estrategias`, tabla por emoción basada en Zones of Regulation + apoyos TEA + ESE preescolar, con `EMOCIONES.calma` de respaldo; **no es lista de la SEP** — ver DATOS-AGENDAS-Y-CALMA) que suenan al tocarlas, y —**solo** si la emoción está en `EMOCIONES.respira` (triste, enfadado, asustado, nervioso, cansado, aburrido)— el **EJERCICIO-DE-RESPIRACION** con su título «Respira un momento» (círculo que crece/encoge8 s con «Inhala…/Suelta…», **animación solo con CSS**: ningún temporizador de JS queda vivo al cambiar de pantalla; con `prefers-reduced-motion` se queda estático con «Respira despacio»). Feliz, alegre y sorprendido pasan directo a «¿Qué me ayuda?»: no se les pide «suelta». **Intención del módulo**: (1) poner nombre a lo que siente —identificación emocional, clave en TEA—, (2) una pausa de respiración para bajar el ritmo cuando lo necesita, (3) estrategias concretas y visibles; siempre sin puntuaciones, cronómetros ni castigos. |
| **MICRÓFONO-PRACTICA** | `js/mic.js` | Práctica de pronunciación: comparador de voz, motor del navegador y motor offline (Vosk). Códigos de error: `sin-permiso`, `sin-voz`, `tiempo`, `red`, `sin-motor`, `modelo-no-encontrado`, `modelo-fallo`, `sin-biblioteca`, `sin-modelo`, `escritorio-sin-mic`. En la app de escritorio funciona desde la **0.1.4**: la CSP lleva `script-src … 'unsafe-eval'` (sin él el trabajador de Vosk no arrancaba) y el modelo se le pasa por URL directa (`tauri://`). |
| **CONTROLADOR-PRINCIPAL** | `js/main.js` | Estado, navegación, cabecera, arranque y registro del modo offline. |
| **VOZ-OFFLINE (Vosk)** | `js/vendor/vosk.js` | Biblioteca de reconocimiento sin conexión (fichero de terceros, no editar). |
| **MODELO-DE-VOZ** | `modelos/vosk-model-small-es-0.3.tar.gz` | Modelo de español (34 MB) para practicar sin internet. |
| **CABECERA-Y-VUELO-DEL-LOGO** | `index.html` + `js/main.js` + `css/styles.css` | **Menú de3 rayitas** (`MENU-CABECERA`, botón `#boton-menu`): los botones de Herramientas, Ajustes y Créditos ARASAAC (v0.3.30) viven DENTRO del desplegable con los MISMOS `id` (mover un nodo por el DOM no pierde los listeners) → en la vista vertical ya no se cortan el nombre de la app ni el de la sección. Se cierra al tocar fuera, con Escape y al elegir opción (`aria-expanded`). **VUELO-DEL-LOGO**: al terminar de cargar, el picto que «baila» vuela hasta `ICONO-CABECERA` (el icono de la cabecera, siempre visible) y se **permutan** al aterrizar (el viajero desaparece y el otro aparece en el mismo instante → nunca se ven dos). Tres trampas resueltas: (1) la animación CSS `carga-giro` (keyframes) **pisa** el `transform` en línea → viaja un ENVOLTORIZO y el picto baila dentro; (2) sin leer el rectángulo ANTES de mover no hay transición (FLIP); (3) si el vuelo no puede hacerse (movimiento reducido), se muestra igual: todos los caminos terminan en `aterrizar()`. |
| **VIBRACION-ANDROID** | `VibrarPlugin.kt` + `build.rs` + `lib.rs` + `js/ui.js` + `js/screens.js` | `UI.vibrar(ms)`: en la **app Android** llama al plugin nativo `vibrar` (`Vibrator`/`VibratorManager`) con **duración y amplitud**; se detecta por `navigator.userAgent` Android (no depende de `Voz.movil`). En la web normal usa `navigator.vibrate` de respaldo. **Ajustes → Voz y sonido → «Vibración al tocar»**: niveles **Apagada / Suave / Normal / Fuerte** en `localStorage` (`pictoamigos.vibracion`), por defecto Normal (30 ms × factor, amplitud 200); Suave 0,7×/120, Fuerte 1,5×/255. Botón **«Probar vibración»** (`UI.probarVibracion()`): invoca el plugin y muestra el resultado, el estado del sistema (`plugin:vibrar|estado` → Android/SDK, háptica, vibración, ahorro, silencio) o el error REAL. **v0.3.25 (clave para que vibre aunque el sistema tenga la háptica apagada)**: en Android 13+ se usa `VibrationAttributes.createForUsage(USAGE_ACCESSIBILITY)` (o `USAGE_HARDWARE_FEEDBACK` con ahorro de batería) porque AOSP pone `USAGE_TOUCH` a intensidad OFF si `HAPTIC_FEEDBACK_ENABLED=0` e ignora todo uso salvo ACCESSIBILITY si `VIBRATE_ON=0`; la intensidad de accesibilidad no la desactiva ningún ajuste de háptica. El plugin limita duración 1–200 ms y amplitud 1–255; si los argumentos no se leen usa 30 ms/200; si `hasVibrator()` es falso rechaza con aviso visible. Usado en **Atención** (base 30 ms por punto, al tocar y al deslizar), Pizarra/Puzzle al empezar a arrastrar (base 22 ms) y acierto de pronunciación (70 ms). Permiso `VIBRATE` en el manifiesto. Registro en 5 piezas (build.rs con `tick` y `estado`, lib.rs con `Builder::new("vibrar")`, capabilities, `.pro` R8, manifiesto) como Pantalla/Imprimir. **Maqueta**: `.ficha-ajustes` con `grid-template-columns:minmax(0,1fr)` + hijos `min-width:0`, y `.fila-vibracion` con 4 columnas y 13 px: antes los 4 segmentos agrandaban la tarjeta y toda la pantalla se salía a lo ancho a 360 px (scrollWidth 365 > 345). |
| **PANTALLA-ANDROID** | `gen/android/.../PantallaPlugin.kt` + `themes.xml` | «Que se oculte el notch» (petición del autor, siempre): `android:windowFullscreen` en el tema **oculta la barra de estado** (~30 px) y `PantallaPlugin.kt` pone `layoutInDisplayCutoutMode = SHORT_EDGES` para poder **dibujar bajo el recorte** en las dos orientaciones. Las5 piezas del registro (como ImprimirPlugin): plugin inline en `build.rs` · `register_android_plugin` en `lib.rs` **con su propio `#[cfg(target_os="android")]`** (el atributo solo cubre la sentencia siguiente; sin él no compila en escritorio) · permiso `pantalla:default` · `-keep` en `pictoamigos.pro` (R8) · llamada desde `main.js` SOLO con `Voz.movil`. **v0.3.14**: se descubrió que `values-night/themes.xml` (plantilla de Tauri, sin ningún `<item>`) SUSTITUÍA el tema en modo oscuro y el `windowFullscreen` no se aplicaba («el notch no se implementó»): se borró el fichero y `completa()` además **oculta la barra por código** (`insetsController.hide(statusBars())`), así el resultado no depende del tema. **Registro**: en `lib.rs` cada plugin de Android va en SU `Builder::new(...)`: `register_android_plugin` usa `self.name` (el del plugin ruso donde se llama), así que meter las dos clases en el setup de imprimir hacía que PantallaPlugin pisara a ImprimirPlugin (0.3.13: «se perdió la impresión» y «el notch no se aplicó», un mismo fallo). Trampas en AGENTS. |
| **LEYENDA-DENTRO-DE-LA-ESCENA** | `js/screens.js` + `css/styles.css` | En Formar Frases la leyenda «Frase X de Y» vive DENTRO del cuadro de la escena (posicionada arriba a la izquierda, con pastilla de fondo), no en una fila propia. Medido antes/después: en 844×390 los botones se salían 19 px por debajo del borde y en 390×844 se cortaba la línea de ayuda (23 px); ahora **no hay scroll en ninguna de las dos** (`#vista` scrollH = clientH) y no hay solapes. En apaisado la rejilla pasa de 4 filas a 3 (la de la leyenda desaparece: con la fila vacía sobraban 8 px de hueco). **MARGEN-DE-LA-ESCENA**: el cuadro gana 3 px por lado (`margin: 3px`) — en vertical los márgenes pasan de 16/16 a 19/19 — y la escena baja de 211 a 180 px de alto (≤560 px de ancho) y de 189 a 183 en apaisado. |
| **ZONA-JUEGOS** | `js/screens.js` (home) + `css/styles.css` | Área especial en el HOME (petición del autor, v0.3.15: «en lo que salgan más minijuegos y le ponemos un área especial»): título «Juegos» + `.rejilla-juegos` con las tarjetas. Va **debajo** de `.rejilla-niveles` y **fuera** de ella, para que el repintado del filtro (fila Campos Formativos) no la borre. Fondo crema y borde punteado para que se lea como SECCIÓN, no como una tarjeta más. |
| **MEMORAMA** | `js/screens.js` (nueva pantalla) + `css/styles.css` | Juego de pares: cartas boca abajo con pictogramas, se giran de dos en dos y hay que encontrarlas. **Selección** (igual que en Ajustes/Imprimir): número de pares (3·4·6·8, `crearSegmentos`) y tema (`crearSelector`, con «Todo aleatorio»); lo que sale es **siempre aleatorio** (`UI.barajar`), sin repetir y solo con pictograma real. Al descubrir suena la palabra; al acertar la pareja se queda en verde y al terminar `UI.felicitar`. Registrada en `main.js` (`TITULOS` + `PANTALLAS_DE_ABAJO`). **Medido en el navegador**:390×844 y844×390 sin scroll, 0 solapes,0 errores de consola; victoria probada de punta a punta. El pool usa `nivelesDeJuego()` (SIN niveles con supervisión de adulto, petición del autor). Trampas: los valores de `crearSegmentos` van como **cadena** (compara con `dataset.valor`), el giro se hace rotando **las caras** (la perspectiva va en el botón) y en apaisado las columnas las pinta el JS en `--cols-ap` (con4 columnas el tablero medía418 px en390 de alto; ahora una fila:91×99). **v0.3.31**: `z-index` explícito en `.cara-frente` (1→2 al girar) y `.cara-atras` (2→1): en **WebKitGTK** (app Linux) la cara de atrás seguía pintándose encima y no se veía el picto al girar; en Chromium no pasaba. |
| **PUZZLE** | `js/screens.js` (nueva pantalla) + `css/styles.css` | Rompecabezas: picto al AZAR, parte en4/6/9 piezas y hay que armarlo; la imagen completa se ve pequeña en la barra (arriba a la derecha) y el tablero ocupa todo el ancho. Se toca una pieza y otra para intercambiarlas, o se ARRASTRA una pieza sobre otra. Las piezas son **porcentajes de fondo** (`background-size` cols×100 % + `background-position` c/(cols−1)×100 %): el tablero tiene que ser **cuadrado** como el picto (medido 299×299) o la imagen sale estirada. **Trampa**: hay que poner TAMBIÉN `background-image` en cada pieza — solo con size/position salían en blanco. En apaisado se limita por ALTO (con el ancho completo medía796×796 en390). |
| **LETRAS** | `js/screens.js` (nueva pantalla) + `css/styles.css` | «Busca la letra»: una LÁMINA con la letra a buscar (arriba, a la derecha) y una cuadrícula de letras aleatorias donde ESA letra sale el20 % de las casillas (mínimo3) y en el resto NO aparece, para que el niño sepa cuáles contar. La letra es **aleatoria** o la elige el maestro (selector A–Z); la cuadrícula se elige (4×4 ·5×5 ·7×5). Tocar una igual la deja en verde; una distinta parpadea en rojo y NO se queda. Al terminar felicita. |
| **ATENCION** | `logica/src/atencion.rs` + `wasm/src/lib.rs` + `js/screens.js` | «Copia el patrón» (petición del autor, v0.3.17): dos cuadros de puntos lado a lado — uno con el patrón y otro en blanco — y el niño toca los puntos EN ORDEN (como el patrón de bloqueo del móvil); cuando lleva los mismos puntos que el modelo se compara el trazo (verde/rojo). **Es la primera pantalla hecha con la regla «RUST PRIMERO»**: las REGLAS viven en `logica/src/atencion.rs` (`camino`, `coincide`, `avanzar`, `nivel` +6 pruebas en `logica/tests/atencion.rs`) y salen al JS por el wasm (`Logica.atencion_camino/_coincide/_avanzar/_nivel`, puente nuevo en `wasm/src/lib.rs`; `js/wasm/` regenerado con `tools/build-wasm.sh`). En el JS solo queda el DOM. Progresión: rejilla3×3 →4×4; puntos3,4,5,7,8,9 (el6 se salta) y `POR_NIVEL`=3 («2 o 3» →3) — todo decideso EN RUST. Progreso en `localStorage` (`pictoamigos.atencion`). **Trampas**: las líneas van en un `<svg viewBox0 0100100 preserveAspectRatio="none">` para que ENCAJEN con los puntos (que van en %): con la escala por defecto se desalinearían si el cuadro no fuera cuadrado; y en apaisado el ancho del par se limita a `40vh` por cuadrado (con44vh se pasaba7 px → scroll). **v0.3.19**: en VERTICAL los dos cuadros van uno debajo del otro y más grandes (252 px, `calc((100vh − 340px)/2)`); en APAISADO los controles 3×3/4×4 a la IZQUIERDA, los botones Borrar/Otra a la DERECHA y los cuadros en el centro; vibración nativa al tocar o deslizar cada punto (`UI.vibrar(30)` → `VibrarPlugin` (el nivel de Ajustes lo escala); ver VIBRACION-ANDROID). **v0.3.18**: (a) DESLIZAR EL DEDO en pantalla táctil —petición del autor— con `pointerdown/pointermove/pointerup` sobre el cuadro del niño y detección por **SEGMENTO** (posición anterior→actual), no por posición puntual, para que un gesto rápido no se salte un punto; y (b) arreglo del **paso de las líneas**: se calculaba al CREAR la función, así que al cambiar a4×4 los puntos se movían pero las líneas se quedaban con el paso de3×3 («no cuadran»). Medido: desfase línea-punto **0** tras el arreglo y arrastre probado de punta a punta (verde). |
| **ABECEDARIO** | `js/screens.js` (nueva pantalla) + `css/styles.css` | Las 27 letras (A–Z + Ñ) en tarjetas con la letra grande y debajo su NOMBRE («B · be», «Z · zeta»), con botón doble ABC/abc (se recuerda) y micrófono que valida el nombre (`VARIANTES` nuevas en `logica/src/comparador.rs` Y en `tools/referencia/mic-original.js`: «be» acepta «ve», «ce» acepta «se»…; oro regenerado). Tarjeta en el HOME.  **v0.3.22**: sus tarjetas usan `.tarjeta-letra` (no `.tarjeta`), así que no quedaban bloqueadas mientras el micrófono escucha; añadida a `.vista.bloqueando-practica .tarjeta-letra { pointer-events:none }` (el botón-mic es hermano y sigue respondiendo para cortar la escucha). **v0.3.26**: (1) TODAS las letras tienen voz: sus nombres estaban casi todos fuera de `fonemas.js` y decían «Esta palabra aún no tiene voz incluida»; ahora `tools/fonemas.py` incluye `NOMBRES_ABECEDARIO` y se regeneró `fonemas.js`; (2) en VERTICAL la rejilla es de **2 columnas** (`width:100%` + `min-width:0`, `grid-template-columns: repeat(2,minmax(0,1fr))`; escritorio ≥900 px usa auto-fill) — antes `.rejilla-abc` se salía a lo ancho (A–G) por el `margin-inline:auto` sin width; scroll solo vertical y tarjetas con más espacio interior; (3) el picto de la tarjeta del HOME ya no es «leer» (niña con libro): es **ABC de colores** (`990010`, propio). **v0.3.27**: las 15 letras de una sílaba (a, be, ce, de, e, ge, i, ka, pe, cu, te, u, uve, ye, o) usan portador «la letra... X» + recorte (la G con umbral 1 %; con 4 % sonaba «que»); las de dos sílabas (efe, hache, jota, ele, eme, ene, eñe, erre, ese, uve doble, equis, zeta) siguen sintetizándose aisladas porque ya suenan bien. |
| **NUMEROS-CON-DEDOS** | `tools/generar-dedos.py` + `js/screens.js` + `preparar-dist.rs` | En el nivel «Números», botón doble Números / Dedos (se recuerda): cambia los10 pictos de números por manos contando con los dedos (`pictos/dedos-N_300.webp`, dibujados por el script; `preparar-dist` los copia porque no son ids de ARASAAC). Se pidió «muestra10 con dedos no con número». **v0.3.21**: en modo Números el 10 salía con dedos porque `pictos.js` tenía «diez» → 7025 (una mano de ARASAAC); ahora «diez» → **29254** (el número 10). ARASAAC NO tiene una serie de manos contando 1–10 (solo genéricos: 9826/26035 «dedos», 3298 «dedo», 2714 «contar»), así que los `dedos-N` dibujados se quedan para el modo Dedos. |
| **AGENDAS-EDITABLES** | `js/screens.js` (agendas) | `buscarAgenda` busca primero en las guardadas → una plantilla modificada (mismo id) gana a la de fábrica; la lista no la duplica; el editor tiene «Editar una agenda» (de fábrica y propias) y «↺» para restaurar una de fábrica. Antes solo se podían crear. **Lista de agendas (v0.3.20)**: el rótulo de las tarjetas parte en hasta4 líneas (`.tarjeta-agenda .etiqueta`, que se monta a mano y no pasa por `ajustarEtiqueta`), y `.rejilla-niveles` lleva `width:100%` porque `margin-inline:auto` anulaba el stretch y la rejilla tomaba796 px dentro de358 (5 columnas de148 en un móvil de390 → nombres cortados). Medido a360/390/1024 sin textos cortados. |
| **ATRAS-ANDROID** | `js/main.js` | El gesto/botón de atrás del móvil regresa a la pantalla anterior y solo SALE en el inicio: `historial` de `estado` por cambio de PANTALLA (no por frase), y el evento `back-button` del plugin `app` de Tauri v2 se registra SOLO fuera de home (canal `transformCallback` + `plugin:app|register_listener`; al llegar a home se quita → el sistema sale). |
| **PIZARRA-GESTOS** | `js/screens.js` (montarArrastre) | El carrusel se desliza con el dedo en horizontal (scrollLeft manual); un picto se ARRASTRA solo con **pulsación larga** (500 ms sin mover >10 px) o **deslizándolo hacia arriba** (umbral 28 px, y más vertical que horizontal). La detección del paso es por SEGMENTO (para que un gesto rápido no se salte puntos). |
| **ICONOS-DE-LA-APP** | `tools/generar-iconos.py` + `icons/` + `src-tauri/icons/` | **Icono oficial nuevo (22/12/2026): el arcoíris de neurodiversidad** (`~/Descargas/icono_neurodiversidad_infinito-v4.png`,1024×1024 RGBA con fondo transparente). La herramienta acepta ya una IMAGEN: `python3 tools/generar-iconos.py <png>` (si no cuadrada, recorta al centro) y genera **todos** los tamaños: los de Tauri (`src-tauri/icons/32x32 · 128x128 · 128x128@2x · icon.png · icon.ico`) **y** los web (`icons/favicon.png · icon-192.png · icon-512.png`, que son los que usa `manifest.json` y el `<link rel="icon">`). Sin argumento sigue dibujando el logo antiguo. La **pantalla de carga** usa ahora `icons/icon-512.png` (antes el emoji 🧩), con la misma rotación de carga. |
| **PWA-IDENTIDAD** | `manifest.json` | Nombre, iconos, colores e instalación como app. |
| **PWA-OFFLINE** | `sw.js` | Caché: que la app funcione sin internet. |
| **ICONOS** | `icons/*.png` | Logotipo de la app (192, 512 y favicon). |
| **INVESTIGACIÓN** | `docs/INVESTIGACION.md` | Por qué la app está diseñada así (buenas prácticas AAC/TEA). |

### Subsecciones dentro de **PANTALLAS** (`js/screens.js`)

| NOMBRE DE SECCIÓN | Qué controla |
|---|---|
| **PANTALLA-HOME** | Menú principal con **Formar Frases**, los niveles, la tarjeta **Buscar palabras** (solo Avanzado), **¿Cómo me siento?**, **Abecedario**, las secciones de adulto si están activas y la zona **Juegos** (Memorama · Puzzle · Busca la letra · Atención). En **Modo Docente** añade arriba la fila **FILTRO-SEP** (los4 Campos Formativos); en Modo Alumno no se ve. Al pie, el botón **CREDITO-ARASAAC** (v0.3.30): cita visible de ARASAAC que abre Créditos y licencias. |
| **CREDITO-ARASAAC** | `js/screens.js` (home) + `index.html` + `js/main.js` + `css/styles.css` | **v0.3.30** (sugerencia de ARASAAC): la cita de atribución se ve al pie del Inicio (`button.credito-arasaac`, alto mínimo 44 px; al tocarla abre Créditos y licencias) y hay un tercer botón en el menú de cabecera (`#boton-creditos`, `aria-label` «Créditos y licencias (ARASAAC)»). Las hojas impresas y los PDF ya llevaban la cita al pie. |
| **PANTALLA-NIVEL** | Rejilla de pictogramas que suenan al tocarlos (para cambiar de nivel se vuelve al menú con la casita). |
| **PRACTICA-DE-PRONUNCIACION** | Botón de micrófono de cada tarjeta: escucha, compara, felicita o pide repetir. |
| **PANTALLA-FRASES** | Lógica de «arma la frase»: imagen, huecos, opciones, acierto/error, frase completa. |
| **PANTALLA-AJUSTES** | Agrupado en **6 bloques con título** (**BLOQUES-DE-AJUSTES**): Modo de uso · Contenido · Secciones con supervisión de adulto · Voz y sonido · Micrófono · Acerca de. Dentro van el nivel (Básico/Medio/Avanzado), la densidad de tarjetas, la velocidad y el **origen de la voz** (en la app: **Voz local KittenTTS, defecto** · Voz del dispositivo; en la web: Automática · Voz local (si el navegador soporta Worker+WASM) · Voz del dispositivo), el micrófono, el sonido y **Vibración al tocar** (solo si el dispositivo puede vibrar: Apagada/Suave/Normal/Fuerte + «Probar vibración»). |
| **AJUSTE-DE-CONTENIDO** | Pastilla dividida en tres (**Básico · Medio · Avanzado**) al principio de Ajustes: cuántas palabras enseña la app. Básico viene elegido por defecto y se guarda en el dispositivo. |
| **BUSCADOR-DE-CATALOGO** | Pantalla «catalogo»: caja de texto + rejilla con las palabras del catálogo de ARASAAC que empiezan igual. Solo aparece en el nivel **Avanzado**. |
| **PANTALLA-CREDITOS** | Fichas: «¿Encontró una falla?» (enlace al issue fijado #4, ver REPORTAR-FALLAS), Autoría (Francisco Javier Fuentes Rodriguez), Licencia de la app (GPL-3.0 o superior; `LICENSE` incluido en el paquete) con aviso de que los pictogramas ARASAAC son CC BY-NC-SA (no comercial), Pictogramas ARASAAC con cita obligatoria + nota de los pictos propios (5 IA 990001–990005, dedos 1–10, ABC 990010), Voz (Kitten TTS 2 Nano int4 · Sofia, Apache-2.0, ~9,4 MB; espeak-ng GPL-3.0 solo al compilar; ONNX Runtime Web en la web; Piper/MP3 histórico), Reconocimiento de voz (Vosk/Kaldi + `vosk-model-small-es-0.3` y Vosk-Browser, Apache-2.0), Imágenes con IA (SDXL base 1.0, CreativeML Open RAIL++-M sin derechos sobre las salidas: 12 escenas + 5 pictos propios con ComfyUI; La Catrina de Posada como referencia), Programas y bibliotecas (ONNX Runtime MIT, Tauri 2 + plugins MIT/Apache-2.0, jsPDF MIT, espeak-ng solo al compilar; ARASAAC como pictogramas y catálogo incluidos, sin consultar su API al usarse; herramientas de creación: Rust, wasm-bindgen, Python, ComfyUI, Pillow, API pública de ARASAAC solo al generar el catálogo, ffmpeg/LAME histórico, GitHub Actions), y Agradecimientos (@auroraelizondo760827). **Los modelos de IA que ayudaron a crear la app (MiMo, Qwen3.8 Flash Next, DeepSeek V4.1 Flash, OpenCode) van SOLO en git (README y este doc), no en la pantalla.** **v0.3.29**: actualizados (antes faltaban ONNX Runtime, Tauri, jsPDF y los 5 pictos IA; espeak-ng ya no es «voz de respaldo» y ffmpeg/LAME ya no se usan). Botón «Créditos y licencias» y botón «¿Algo no funciona? Reportar una falla» al final de Ajustes. **v0.3.30**: cita ARASAAC visible al pie del Inicio (`CREDITO-ARASAAC`) y acceso desde el menú de cabecera; ficha de librerías corregida (ARASAAC no se consulta por API en la app). |
| **REPORTAR-FALLAS** | README + `.github/ISSUE_TEMPLATE/falla.md` + `js/screens.js` + issue fijado [#4](https://github.com/MusiCrazyJavier/pictoamigos/issues/4) | **v0.3.29**: guía con ejemplo para reportar fallas, fijada arriba en GitHub (issue #4) y plantilla al abrir un issue nuevo. En la app se enlaza desde Ajustes → «Acerca de» → botón «¿Algo no funciona? Reportar una falla» y desde Créditos (ficha «¿Encontró una falla?» con el ejemplo). `FALLAS = REPO + "/issues/4"` en `js/screens.js`; el enlace abre el navegador (plugin opener, `target="_blank"`). Si cambia el número del issue, actualizar README, AGENTS, DOCUMENTACION y `screens.js`. |
| **CAPTURAS-DEL-README** | `docs/capturas/01..18-*.png` + sección «📸 Capturas de pantalla» de `README.md` | **v0.3.29**: galería de 18 capturas, todas en **vista de celular 390×844** y con **contenido Avanzado + todas las secciones de adulto activas** (Inicio, Ajustes, Formar Frases, Comunicación · ¡Muy bien!, Pizarra, Imprimir 3×4, Abecedario, Memorama, Puzzle, Busca la letra, Atención, Emociones, Herramientas, Créditos y licencias, Buscar palabras, Agendas «Primero – Después», Agenda abierta (Rutina de la mañana con 1 paso hecho) y Editor de agenda — 18 en total). La antigua `02-ajustes.png` estaba duplicada y desactualizada (0.2.3, «9273 audios»); se rehízo. Generadas con un iframe 390×844 sobre el servidor local (sin barras de scroll) y recortadas a 390×844. |
| **DESCARGAS-WEB** | `docs/descargar.html` + botones de `README.md`/`README.en.md` | **v0.3.29**: página de descargas pública (`https://musicrazyjavier.github.io/pictoamigos/docs/descargar.html`) que consulta `api.github.com/.../releases?per_page=10`, coge la primera release **publicada** (las betas son *pre-release*, por eso no vale `/releases/latest`) y pinta botones directos a los assets: Android APK, Windows (.exe y .msi), Linux (AppImage/.deb/.rpm) y macOS .dmg, más «Probar en el navegador». Sin dependencias ni rastreo. En el README (ES e EN) hay botones/insignias con **URLs directas a la versión actual**: al subir versión hay que actualizarlas (la página dinámica no). |
| **README-EN** | `README.en.md` | Resumen en inglés del proyecto (qué es, descargas, capturas, privacidad, tecnología, licencia y atribución ARASAAC, cómo reportar), con selector de idioma en ambos README. Mantener al día al cambiar datos visibles. |
| **DIFUSION** | `docs/DIFUSION.md` | Guía de canales: lo ya hecho en el repo y lo pendiente fuera (catálogo de software de ARASAAC, IzzyOnDroid, F-Droid, AUR, Flathub, *awesome lists*, comunidades), con **textos listos** para copiar (ARASAAC en español, IzzyOnDroid en inglés, entradas de awesome, publicación para familias/docentes) y esbozo de PKGBUILD. |
| **FASTLANE-ANDROID** | `fastlane/metadata/android/{es-MX,en-US}/` | **v0.3.29**: metadatos de tienda que piden F-Droid e IzzyOnDroid: `title.txt`, `short_description.txt` (≤80), `full_description.txt`, `images/icon.png` (512×512) + 8 `images/phoneScreenshots/` (390×844) y `changelogs/<versionCode>.txt` (hoy `3029.txt`). Al subir versión se añade el changelog nuevo con el `versionCode`. |
| **AUR-PKGBUILD** | `packaging/aur/PKGBUILD` + `.SRCINFO` | **v0.3.31**: `pictoamigos-bin` (x86_64, `GPL-3.0-or-later` + `CC-BY-NC-SA-4.0`, `pkgdesc` en inglés de 68 caracteres) que descarga el `.deb` oficial del release y lo desempaqueta con `bsdtar` usando `data.tar.*`; `depends=('gtk3' 'webkit2gtk-4.1' 'gst-plugins-base' 'gst-plugins-good')`; instala `LICENSE` en `/usr/share/licenses/` y aplica `chmod -R go-w "$pkgdir"`. Los dos `sha256` (deb 0.3.31: `788b1e2b…`; LICENSE) están verificados y el paquete **se construyó con `makepkg` en Arch** (29/12/2026, `pictoamigos-bin-0.3.30-1-x86_64.pkg.tar.zst`); falta `namcap`/instalación y subirlo con la cuenta AUR del autor. |
| **PR-AWESOME** | `docs/pr/awesome-accessibility.md` · `docs/pr/awesome-autism-tech.md` | Borradores listos para enviar (línea exacta, contexto, título, cuerpo y pasos en GitHub). `awesome-accessibility` → *Speech and AAC* (orden alfabético); `awesome-autism-tech` → *Open Source*. No se envían solos: el PR sale de la cuenta de GitHub del autor. |


| **PUERTA-DE-ADULTO** | Componente ÚNICO en **`js/ui.js` → `UI.puertaAdulto()`**: pregunta de adulto (multiplicación) que hay que acertar antes de activar algo. Lo usan **los5 sitios**: los dos interruptores de Ajustes (*Autocuidado* y *Temas sensibles*, apagados por defecto), el **Modo Docente**, **Imprimir Pictos** y **crear/editar agendas** (PANTALLA-AGENDAS). Antes había3 copias del panel; ahora solo una. |
| **AJUSTES-DEL-MICRÓFONO** | Interruptor del micrófono, exigencia (fácil/normal/estricto), motor y descarga sin conexión. |
| **BLOQUES-DE-AJUSTES** | Agrupa las filas de Ajustes en6 bloques con un `p.titulo-bloque`. Solo reordena: no quita ningún ajuste. |
| **MODO-DE-USO** | Pastilla **Alumno · Docente** (en `js/contenido.js`, clave `pictoamigos.modo`). Alumno por defecto. Activar Docente pide puerta de adulto; volver a Alumno es inmediato. |
| **DENSIDAD-DE-TARJETAS** | Cuántos pictogramas por fila en la rejilla de un nivel (`pictoamigos.densidad`): automática (defecto) o **1 · 2 · 3**. Clase `.densidad-N` sobre `.rejilla-pictogramas` → gana a los media query responsivos. |
| **FILTRO-SEP** | Fila de *chips* con los4 Campos Formativos que solo se pinta en Modo Docente. Filtra `fusion.base` y `fusion.nuevos`; las herramientas (Formar Frases, Buscar, Pizarra, Imprimir) y las secciones de adulto **no se filtran**. |
| **PANTALLA-AGENDAS** | Agendas «Primero – Después»: lista, vista con pasos en orden (Primero/Después, ✓ y burbuja «Primero va…»; en vertical rejilla de2 columnas) y editor tras puerta de adulto (crear, editar y borrar; también rutinas de fábrica, con ↺ para restaurar). Clave `pictoamigos.agendas` en `localStorage`. |
| **PANTALLA-EMOCIONES** | «¿Cómo me siento?»:9 emociones → tarjeta en grande + estrategias de la emoción elegida (con `calma` de respaldo) + ejercicio de respiración (solo CSS, según la emoción). |

### Subsecciones dentro de **MICRÓFONO-PRACTICA** (`js/mic.js`)

| NOMBRE DE SECCIÓN | Qué controla |
|---|---|
| **COMPARADOR-DE-VOZ** | Normaliza y compara lo dicho con la palabra (Levenshtein + tolerancias). Tolera **muletillas** (`el ocho`, `número uno`, `es un león`, `dame diez`), acepta **cifras** (`8` = ocho) y **sinónimos** (`pescado` = pez) — **en Rust (`logica/src/comparador.rs`)**, con la referencia congelada en `tools/referencia/mic-original.js` para la paridad; el JS delega en el wasm. Umbrales: fácil 0,5 · normal 0,6 · estricto 0,8. Si el reconocedor no devuelve nada con una palabra suelta (**sin-voz/vacio/tiempo**) se **reintenta una vez** automáticamente; al fallar se enseña lo oído («Te oí: …»). |
| **MOTOR-NAVEGADOR** | Web Speech API (0 MB), con modo sin conexión si el navegador lo permite. En Android WebView no se usa (el proceso muere): allí va directo a Vosk. |
| **MOTOR-OFFLINE-VOSK** | Modelo Vosk local (34 MB): descarga, caché y reconocimiento sin internet. |
| **SELECCION-DE-MOTOR** | Qué motor usar, reintentos y códigos de error. |

### Subsecciones dentro de **COMPONENTES-UI** (`js/ui.js`)

| NOMBRE DE SECCIÓN | Qué controla |
|---|---|
| **BOTÓN-DE-MICRÓFONO** | Botón redondeado encima de cada tarjeta (nunca dentro de otro botón). |
| **FELICITACIONES** | Animación de estrellas «¡Muy bien!» y burbuja «¡Otra vez!». |

### Subsecciones dentro de **SISTEMA-DISEÑO** (`css/styles.css`)

`A) TOKENS` · `B) BASE` · `C) CABECERA` · `D) TARJETAS` · `D2) MICRÓFONO Y FELICITACIONES` ·
`E) REJILLAS` · `F) PANTALLA-FRASES` · `F2) PANTALLA-PIZARRA` · `G) AJUSTES` ·
`H) AVISOS` · `I) ANIMACIONES` · `J) RESPONSIVE` (tablet/PC/móvil pequeño) ·
`M) PIZARRA EN MÓVIL` · `N) PANTALLA CORTA` (móvil apaisado) ·
`O) IMPRIMIR PICTOS` · `P) IMPRESIÓN (hoja Carta)` · `O) BLOQUES DE AJUSTES Y FILTRO SEP` ·
`Q) FASE C — AGENDAS Y CALMA` · `K) ACCESIBILIDAD` (foco, contraste, movimiento reducido)

---

## 🧭 Recetas rápidas

### 1. Añadir un nivel nuevo
Archivo: **DATOS-NIVELES** (`js/data/niveles.js`)
```js
{ id: "mascotas", nombre: "Mascotas", icono: "perro",
  color: "#E8F6EC", palabras: ["perro", "gato", "pez", "mariposa"] },
```
Si una palabra no está en **DATOS-PICTOGRAMAS**, la tarjeta sale sin imagen (solo texto). Para que la **voz local** la pronuncie necesita estar en `js/data/fonemas.js` (ver paso 5 de la receta 2).

### 2. Añadir una palabra a un nivel existente
1. Buscar el ID: `https://api.arasaac.org/api/pictograms/es/search/PALABRA` → campo `_id`.
2. Añadir `"palabra": ID,` en **DATOS-PICTOGRAMAS**.
3. Añadir `"palabra"` en la lista `palabras` del nivel en **DATOS-NIVELES**.
4. **Comprobar visualmente** que la imagen corresponde a la palabra.
5. Regenerar los fonemas para la voz local: `uv run --with kittenml python tools/fonemas.py`.
   Si tocaste datos de `js/data/`, regenera también `datos.json` + golden + wasm (ver `AGENTS.md`).

### 3. Añadir una frase
Archivo: **DATOS-FRASES** (`js/data/frases.js`)
```js
{ id: "f13", imagen: 7202, palabras: [
    { t: "El" }, { t: "gato", p: "gato" }, { t: "come", p: "come" } ] },
```
- `t` = texto que se muestra y se pronuncia.
- `p` = clave de **DATOS-PICTOGRAMAS** (opcional; sin `p` es tarjeta de solo texto, ideal para artículos).
- `imagen` = ID ARASAAC de la imagen grande (pista).

### 3ter. Añadir una agenda de ejemplo (Fase C)
Archivo: **DATOS-AGENDAS-Y-CALMA** (`js/data/agendas.js`)
```js
{ id: "pl-cumple", nombre: "Día de cumpleaños",
  pasos: ["familia", "comer", "jugar"] },
```
- Cada paso tiene que ser una palabra de **DATOS-PICTOGRAMAS** (vocabulario
  Básico): así hay imagen y fonemas/voz en **cualquier** paquete, incluso el Básico,
  que no lleva `catalogo.js`. Si falta, la tarjeta sale sin imagen.
- De **2 a 8 pasos** (más de8 y la vista no cabe sin scroll). El `id` de
  plantilla empieza por `pl-`; las que crea el adulto llevan `c<timestamp>`
  y viven en `localStorage` (`pictoamigos.agendas`), nunca en este fichero.
- Las **emociones** están en el mismo archivo, en el objeto `EMOCIONES`
  (`palabras` = las9, `respira` = las que piden pausa, `estrategias` = tabla
  por emoción, `calma` = respaldo): mismas reglas de palabras.

### 3bis. Elegir cuánto contenido ve el niño (en el dispositivo)
Ajustes → **Contenido** → pastilla de tres (*Básico · Medio · Avanzado*).
Está en **Básico** por defecto y se queda guardado en el dispositivo:
- **Básico**: los niveles de siempre, todos con imagen y voz dentro de la app.
- **Medio**: aparecen 10 niveles nuevos bajo el rótulo «Más palabras (nivel Medio)»,
  con su imagen y sus fonemas para la voz local.
- **Avanzado**: además aparece la tarjeta **Buscar palabras**: escribes dos letras y
  salen los pictogramas del catálogo de ARASAAC que empiezan igual.

En Avanzado conviene estar con internet la primera vez si el paquete no lleva las
imágenes del catálogo: las que falten se descargan al CDN y se quedan guardadas; la
voz local tiene fonemas para todo el vocabulario (o se puede usar la voz del dispositivo).
Ver **NIVEL-DE-CONTENIDO** (`js/contenido.js`) y la receta 5ter.

### 4. Cambiar la voz o su velocidad
Archivo: **MOTOR-DE-VOZ** (`js/audio.js`). La velocidad y el Origen de la voz se ajustan en **Ajustes** (se guarda en el dispositivo).

**La voz actual (Fase E3, sin MP3)** es el modelo local **KittenTTS2** (ONNX int4 + estilo Sofia, ~9,4 MB embebido en el binario de Tauri; `src-tauri/src/voz.rs`). En la web se usa la voz del dispositivo (Web Speech API); si no hay voz en español o se elige **«Voz local»**, el mismo modelo se descarga (~23 MB, queda en caché) y sintetiza en WASM (`js/voz-worker.js`). **No hay audios MP3**: `js/data/sonidos.js` está vacío desde la E3 y la voz se apoya en los fonemas de `js/data/fonemas.js`.

| Dónde / modo (`Voz.config.modo`) | Comportamiento |
|---|---|
| **App** (`kitten`, por defecto, «Voz local») | KittenTTS2 en el dispositivo (Rust/ONNX), sin red. |
| **App** (`sistema`, «Voz del dispositivo») | Web Speech API del dispositivo. |
| **Web** `auto` («Automática», por defecto) | Voz del dispositivo si hay voces en español; si no, pasa sola a KittenTTS2 en WASM. |
| **Web** `kitten` («Voz local (la de la app)») | KittenTTS2 en WASM dentro del navegador (~23 MB la primera vez, en caché). |
| **Web** `sistema` («Voz del dispositivo») | Web Speech API del dispositivo. |

**Si una palabra nueva no se pronuncia con la voz local**: falta su entrada en `js/data/fonemas.js`. Regenera los fonemas con:

```bash
uv run --with kittenml python tools/fonemas.py
```

(Es un fichero GENERADO: no editarlo a mano; ver **GENERADOR-DE-FONEMAS**).

**Histórico**: hasta la Fase E3 la app incluía audios pregrabados generados con Piper TTS. La **Fase E2** (excepciones pregrabadas para palabras que KittenTTS pronuncie mal) está **APLAZADA** y `tools/generar-audios.py` queda **dormido**; no forma parte de la app actual.

**v0.3.27 — palabras de una sílaba sin audios**: las letras y palabras de una sílaba que el modelo pronuncia mal aisladas se arreglan con una frase portadora («la letra... X» / «dime... X») y el recorte del último bloque (`recorte_portador` en Rust / `recortePortador` en el worker). Sigue **sin audios pregrabados**: la E2 no se ha reactivado.

### 4bis. Solucionar «no se escucha la voz»
1. **Ajustes → Origen de la voz**: en la app, *Voz local (recomendada)* o *Voz del dispositivo*; en la web, *Automática*, *Voz local* (si aparece) o *Voz del dispositivo*.
2. En la web, si no hay voces en español, deja **Automática** (pasa a Voz local) o elige **Voz local**.
3. En la app, comprueba que el paquete lleva la voz local y que el texto tiene fonemas (`js/data/fonemas.js`); si es nuevo, ejecuta `tools/fonemas.py`.
4. Tras cambiar JS/HTML, sube `CACHE_VERSION` en **PWA-OFFLINE** (`sw.js`) y recarga con Ctrl+F5.

### 5. Cambiar colores, tamaños o esquinas
Archivo: **SISTEMA-DISEÑO** → sección `A) TOKENS`.
Los radios de las tarjetas están en `--radio-tarjeta`.

### 5bis. Añadir o actualizar pictogramas (WebP)
Los pictogramas empaquetados son **WebP sin pérdida** (imagen idéntica al PNG,
~45 % menos peso): `pictos/{ID}_300.webp` para todas las tarjetas y
`pictos/{ID}_500.webp` SOLO para las imágenes grandes de FRASES.
Ahora mismo `pictos/` trae el **catálogo completo de ARASAAC** (14.079
pictogramas) más 5 pictos propios de IA y los 10 dedos del modo Dedos: 14.094
WebP de 300 px + 11 de 500 px para frases (~137 MB). `pictos/ids.txt` lista los IDs.

**Traer el catálogo completo (o reponer lo que falte):**
```bash
python3 tools/descargar-pictos-arasaac.py                # todo el catálogo
python3 tools/descargar-pictos-arasaac.py --solo-explorar # solo contar cuántos hay
python3 tools/descargar-pictos-arasaac.py --ids 7202,7114 # solo esos
```
Recorre la numeración del CDN oficial (ARASAAC no publica paquete completo ni
permite listar el directorio, y su API no pagina), sondea y descarga en la misma
pasada, y es **reanudable**: lo que ya está en `pictos/` no lo vuelve a pedir.
Mantiene ~18 peticiones por segundo por educación con el servidor de ARASAAC.

**Añadir un pictograma suelto:**
1. Descargar el PNG del CDN (`static.arasaac.org/pictograms/{ID}/{ID}_300.png`,
   también existe `_500.png`) y guardarlo en `pictos/`.
2. Ejecutar `python3 tools/preparar-pictos.py` (necesita ffmpeg): convierte los
   PNG nuevos a WebP y elimina los PNG (solo mantiene 500 px para frases).
3. Subir `CACHE_VERSION` en **PWA-OFFLINE**. Si falta un WebP, la app cae sola
   al PNG del CDN y, sin red, muestra el texto (**COMPONENTES-UI** → `imagenPicto`).
   El service worker no precarga los 14.079: los va guardando cuando se usan,
   así que el paquete puede traer solo un subconjunto y seguir funcionando.
⚠ No vectorizar (SVG): ARASAAC no publica sus fuentes vectoriales y la
auto-vectorización degrada la imagen, que es justo lo que un niño AAC necesita
estable. Si ARASAAC publicase SVG oficiales, usarlos directamente.
⚠ WebP con pérdida: probado y descartado, pesa MÁS que el sin pérdida (el canal
alfa de los recortes castiga mucho) y baja la nitidez de los bordes.

### 5ter. Cambiar qué palabras entran en cada nivel de contenido
El ajuste **Contenido** de Ajustes (Básico · Medio · Avanzado) decide cuántas
palabras ve el niño. Qué hay dentro de cada nivel se genera, no se escribe a mano:

| Nivel | Qué incluye | Ficheros |
|---|---|---|
| **Básico** (por defecto) | Lo de siempre: 217 palabras y 10 niveles, con imagen y voz local (fonemas) | `pictos.js`, `niveles.js` |
| **Medio** | +1.783 palabras y +10 niveles elegidos por relevancia, con imagen y voz local | `niveles-medio.js` |
| **Avanzado** | +7.226 palabras en un buscador. En el paquete Avanzado ligero no van las WebP del catálogo (se piden al CDN y quedan en caché); la voz local tiene fonemas para todo el vocabulario y siempre queda la voz del dispositivo | `catalogo.js` |

**Regenerar Medio y Avanzado** (en este orden):
```bash
python3 tools/catalogo-arasaac.py        # 1. metadatos de los pictogramas -> pictos/nombres.jsonl
python3 tools/niveles-arasaac.py         # 2. reparte el catálogo -> niveles-medio.js, catalogo.js (+ audios-nuevos.txt histórico)
uv run --with kittenml python tools/fonemas.py   # 3. fonemas de la voz local para las palabras nuevas
node tools/datos-json.mjs && node tools/paridad.mjs   # 4. datos y golden del port a Rust
cargo test --manifest-path logica/Cargo.toml && bash tools/build-wasm.sh
```
Después: subir `CACHE_VERSION` en **PWA-OFFLINE**. Los pasos 1 y 2 son **reanudables**
(no repiden lo que ya tienen) y el 2 se puede simular sin escribir nada con
`--simulacion`, o cambiar el tamaño del lote con `--lote 2500 --tableros 12`.

**Por qué esas palabras y no otras** (puntos que suma `tools/niveles-arasaac.py`,
auditoría en `tools/relevancia.json`): el «core vocabulary» de ARASAAC (+8), que
ARASAAC lo marque útil para CAA (+4), la frecuencia de la palabra en español
(+6…+2, muestra pública de wordfrequency.info) y su categoría (+2); restan los
temas sensibles (-8, esa parte ya vive en la sección restringida «Mi cuerpo»),
los acrónimos y textos con números (-5), las frases largas (-3) y las categorías
poco útiles para AAC (-2). El nivel Básico **nunca se repite** en los demás.

### 6. Añadir una pantalla nueva
1. Crear la función en **PANTALLAS** (`js/screens.js`), siguiendo el patrón de `home()`.
2. Registrarla en **CONTROLADOR-PRINCIPAL** (`js/main.js`) dentro de `PANTALLAS_DE_ABAJO` y `TITULOS`.
3. Navegar con `ctx.irA("miPantalla", { datos })`.

### 7. Navegación (sin gestos)
**GESTOS-NAVEGACION se eliminó**: el deslizar cambiaba de pantalla sin querer
(un niño que arrastra una tarjeta podía cambiar de nivel a mitad del gesto).
Ahora la navegación es de **un solo botón**: la **casita** de la cabecera
(`#boton-volver` en `index.html`, `SECCIÓN: CONTROLADOR-PRINCIPAL` en
`js/main.js`) vuelve al menú principal. El fichero `js/gestos.js` ya no existe
ni se carga desde `index.html` ni desde la caché de `sw.js`.

### 7bis. Texto en otro idioma / variante (MEJORA FUTURA)

La app está **en español de México**: la voz local es KittenTTS2 (fonemas es-419) y las
palabras de las listas usan la forma mexicana (`ustedes`, no `os` ni
`vuestro`). Los **identificadores** y el catálogo siguen siendo los de
ARASAAC (España): no se tocan, y los pictos no se borran.

A futuro se plantea un **menú de idioma** en Ajustes con tres opciones
—**Español (España)** · **Español (México)** · **English**— que cambie
**todas** las palabras de la app (y el audio con él). Requeriría:

1. Ficheros de cadenas por idioma (todos los textos de las pantallas).
2. Una tabla de equivalencias de palabras por variante
   (`vosotros` ↔ `ustedes`, `os` ↔ `ustedes`…).
3. Un juego de fonemas/modelo de voz por idioma (hoy es-419) o dejar que hable la voz del dispositivo.

Por ahora **no se hace**: es un cambio transversal, no una palabra suelta.

### 8. Cambiar la práctica de pronunciación (micrófono)

- **Exigencia** (cuánto se parece para contar como acierto): `UMBRALES` en **COMPARADOR-DE-VOZ**
  (`0.5` fácil · `0.6` normal · `0.8` estricto; calculados en `logica/src/comparador.rs`). El usuario lo cambia en **AJUSTES-DEL-MICRÓFONO**.
- **Textos de premio / repetición**: **FELICITACIONES** (`UI.felicitar`, `UI.burbuja`) y
  **PRACTICA-DE-PRONUNCIACION** (`practicar()` en `js/screens.js`).
- **Activar o desactivar el botón**: `Mic.configurar({ activado: false })` desde Ajustes,
  o la constante `puedePracticar` de **PANTALLA-NIVEL**.
- **Motor de escucha**: `Mic.config.modo` = `auto` | `navegador` | `offline`.
- **Si el navegador no permite reconocimiento** (p. ej. Firefox): se usa el modelo offline
  si está descargado; si no, el botón muestra «Pide ayuda a un adulto».

### 9. Actualizar el modelo de voz sin conexión (34 MB)
1. Descargar un modelo nuevo de `alphacephei.com/vosk/models` (o copiar el actual).
   ⚠ Ese servidor **no permite CORS**: el modelo debe alojarse en `modelos/` de la app.
2. Reemplazar `modelos/vosk-model-small-es-0.3.tar.gz` (formato `.tar.gz`, sin ficheros `._*`).
3. Actualizar `RUTA_MODELO` en **MOTOR-OFFLINE-VOSK** (`js/mic.js`).
4. Borrar la caché vieja: `caches.delete("pictoamigos-modelo")` o subir `CACHE_VERSION`.
5. Subir `CACHE_VERSION` en **PWA-OFFLINE**.
   Nota: `js/vendor/vosk.js` (5,6 MB) es la biblioteca; solo se actualiza si cambia la versión
   de vosk-browser.

### 10. Activar o desactivar la sección «Mi cuerpo y mi seguridad»
- **Estado por defecto: TODO DESACTIVADO** (no aparece nada en la app).
- En **Ajustes** hay **dos interruptores independientes**, cada uno con su **puerta de adulto**
  (pregunta matemática):
  1. **Autocuidado: Mi cuerpo y Higiene** → vida diaria (CHOP/Vanderbilt: agendas visuales
     de higiene que el niño puede usar solo).
  2. **Temas sensibles: privacidad, límites y pubertad** → para trabajar **siempre con un adulto**.
- Al activar uno, **solo aparecen las tarjetas de ese grupo**, al final del HOME, con el rótulo
  «Sección activada por un adulto». Apagar es inmediato y el estado se guarda por dispositivo.
- Si alguna vez hay que entregarlo ya activado (p. ej. aula concreta), cambiar en
  **DATOS-CUERPO-Y-SEGURIDAD** el `estado` inicial: `{ autocuidado: true, sensibles: true }`.
  ⚠ Solo con decisión explícita de un adulto responsable.

### 11. Cambiar el contenido de esa sección
Archivo: **DATOS-CUERPO-Y-SEGURIDAD** (`js/data/cuerpo.js`)
- Añadir palabra: buscar el ID en `https://api.arasaac.org/api/pictograms/es/search/PALABRA`,
  añadirla a `PICTOS_CUERPO` y a la lista `palabras` del sub-nivel.
- **Obligatorio después**: revisar la imagen en `python3 tools/revision-cuerpo.py`
  → `http://localhost:8137/tools/revision-cuerpo/index.html` (**REVISIÓN-DE-IMÁGENES**),
  regenerar fonemas (`uv run --with kittenml python tools/fonemas.py`) y subir `CACHE_VERSION` (más `datos.json`/golden/wasm si cambió el vocabulario).
- Quitar una palabra o un sub-nivel: borrar su línea.

### 12. Quitar la sección entera
1. Borrar `js/data/cuerpo.js`.
2. Borrar su `<script>` en **NÚCLEO-HTML** (`index.html`).
3. Borrar el bloque **PUERTA-DE-ADULTO** y el de `listaNiveles()`/HOME en `js/screens.js`.
4. Regenerar fonemas/datos (si tocó vocabulario) y subir `CACHE_VERSION`.

### 13. Cambiar los créditos (o añadir una licencia)
Archivo: **PANTALLA-CREDITOS** (`js/screens.js`).
- **Nunca borrar ni reformular la cita de ARASAAC**: es obligatoria por licencia
  CC BY-NC-SA (ver `docs/INVESTIGACION.md` §5).
- Para añadir un componente nuevo, añadir su ficha con: nombre, autoría, licencia y enlace.
- Fichas actuales (v0.3.30): ver **PANTALLA-CREDITOS**. Resumen:
  - Modelos de la app: Kitten TTS 2 Nano (voz) · Vosk/Kaldi + `vosk-model-small-es-0.3`
    y Vosk-Browser (ASR) · Stable Diffusion XL base 1.0 (12 escenas + 5 pictos propios;
    *La Catrina* de Posada como referencia; el modelo no se distribuye).
  - Programas y bibliotecas: ONNX Runtime (MIT), Tauri 2 y plugins (MIT/Apache-2.0),
    jsPDF (MIT), espeak-ng (GPL-3.0, solo al compilar). ARASAAC: pictogramas y catálogo
    incluidos; la app no consulta su API al usarse (solo se usó al generar los datos).
    Herramientas de creación (no van en la app): Rust, wasm-bindgen, Python, ComfyUI,
    Pillow, API pública de ARASAAC (solo al generar el catálogo), ffmpeg/LAME (histórico)
    y GitHub Actions.
  - Modelos de IA para crear la app — **solo en el repositorio (README/docs), NO en la
    pantalla de Créditos**: DeepSeek V4.1 Flash (opencode-go) en 0.3.26–0.3.31; MiMo
    (opencode-go) y Qwen3.8 Flash Next (Strata) en versiones anteriores; OpenCode
    (entorno). Sus créditos **sí se incluyen en las notas de los lanzamientos**; lo
    que no se repite en cada lanzamiento es el agradecimiento personal a la misma
    persona (p. ej. @auroraelizondo760827 solo en los lanzamientos en que ayudó).
  - **No** presentar ffmpeg/LAME ni espeak-ng como «voz de respaldo» actual: ya no se usan
    (solo histórico de Piper / compilación de fonemas).
  - Pictos propios (no ARASAAC): 5 IA (990001–990005), dedos 1–10 y ABC (990010).
  Si se añade un componente, modelo o picto propio, actualizar `creditos()` en
  `js/screens.js`, el README y esta fila.

### 14. Compilar la versión de escritorio / móvil (Tauri)
Archivo: **EMPACADO-TAURI** (`src-tauri/`) + `tools/picto-tools/src/bin/preparar-dist.rs`.

```bash
# 1) Binario de Linux (funciona ya mismo)
cd src-tauri && cargo build --release
./target/release/pictoamigos

# 2) Instaladores (deb, AppImage, msi, dmg)
cargo install tauri-cli          # una sola vez
cd src-tauri && cargo tauri build   # salen en target/release/bundle/

# 3) Desarrollo con recarga
python3 -m http.server 8137      # en otra terminal
cargo tauri dev

# 4) APK de Android (una sola vez: generar el proyecto)
cargo tauri android init --ci     # crea src-tauri/gen/android/ (VERSIONADO)
# 4b) Compilar el APK
cargo tauri android build --target aarch64 --apk
#    sale en: src-tauri/gen/android/app/build/outputs/apk/...
```

**Android — requisitos** (verificado el08/12/2026):

| Qué | Versión usada | Por qué |
|---|---|---|
| Android SDK + NDK | `ndk;27.0.12077973` | la compila Rust |
| Plataforma | `platforms;android-37.0` | `compileSdk = 37` en el template (ojo: **no** existe `android-37`) |
| Build-tools | `35.0.0` | firmado y `aapt` |
| **JDK** | **21** (Temurin) | Gradle 9.6/AGP 9.3 **fallan** con JDK 27: `Unsupported class file major version 71` |
| Targets Rust | `aarch64-linux-android` (+ los demás) | `rustup target add …` |

```bash
# variables de entorno (guardarlas; p. ej. en ~/.config/fish/env o un script)
export ANDROID_HOME="$HOME/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export ANDROID_NDK_HOME="$ANDROID_HOME/ndk/27.0.12077973"
export JAVA_HOME=$(ls -d "$HOME"/jdk21/jdk-21* | head -1)
export PATH="$JAVA_HOME/bin:$HOME/.cargo/bin:$ANDROID_HOME/platform-tools:$PATH"
```

- **CI**: el job `android` de `.github/workflows/build.yml` hace todo esto en el
  runner de GitHub y sube el APK como artefacto (`pictoamigos-android`).
- **Firma**: si existe `key.properties` se usa ese keystore; si no, `app/build.gradle.kts`
  firma el release con la clave de depuración para que el APK sea instalable (es lo que
  hace la CI con `tauri android build --target aarch64 --apk`). Para firma propia, crear
  el keystore y rellenar `key.properties` (ver comentario en `app/build.gradle.kts`).
- **Micrófono**: `RECORD_AUDIO` está en `app/src/main/AndroidManifest.xml` y es
  `required="false"`: sin él la app funciona y solo se oculta el botón de práctica.
- ⚠ **`EN_ESCRITORIO` en `js/audio.js`** distingue escritorio de móvil
  (`ES_TAURI && !ES_MOVIL`). Android **es** Tauri pero **no** es escritorio: si no
  se distingue, la app móvil pierde la voz del sistema y el desbloqueo de audio
  del primer toque.

- **CSP** (`tauri.conf.json > app > security > csp`): permite imágenes de
  `static.arasaac.org`, `blob:` (trabajador de Vosk y audio de la voz local) y audio
  local. Si añades un dominio externo, añádelo también ahí, si no el navegador lo bloqueará.
- ⚠ **Assets del binario**: `tauri::generate_context!()` lee `dist/` al expandir la
  macro en `src-tauri/src/lib.rs`. Si `lib.rs` no cambia, la compilación incremental
  **reutiliza la expansión anterior y empaqueta JS/CSS viejos** (síntoma: la app
  ignora tus cambios). `tools/picto-tools/src/bin/preparar-dist.rs` toca `lib.rs` en cada build para
  evitarlo; si compilaras a mano sin él, ejecuta `touch src-tauri/src/lib.rs`.
- **Caché del WebView**: WebKit guarda `index.html` y los JS/CSS en disco. Por eso
  la ventana abre `index.html?v=VERSION` y los recursos se piden con `?v=VERSION`
  (lo inyecta `preparar-dist`); al subir de versión, los usuarios reciben el
  código nuevo sin borrar nada.
- **En escritorio no se registra el Service Worker** (todo es local; un SW viejo
  podría servir contenido obsoleto). Se desregistra el que hubiera.
- **Iconos**: `src-tauri/icons/` (PNG32/128/256/512 + `icon.ico`). Para regenerarlos
  desde una imagen cuadrada: `python3 tools/generar-iconos.py <png>` (genera también los
  web; el icono oficial es el arcoíris de neurodiversidad; sin argumento dibuja el antiguo).
- **Android** exige Android Studio + SDK; **iOS/macOS** exigen un Mac con Xcode.
- **AppImage y audio**: `bundle.linux.appimage.bundleMediaFramework = true` es
  **obligatorio**; sin él el AppImage no lleva los plugins de GStreamer y la app se
  congela al pronunciar un pictograma (README, «bloqueos en la app de escritorio»).
  Para recompilarlo en Arch/Linux hacen falta:
  `export PATH="$HOME/.local/bin:$PATH"` (patchelf) y
  `export GSTREAMER_HELPERS_DIR=/usr/lib/gstreamer-1.0`.
- El modelo de **reconocimiento** Vosk (34 MB) **se incluye en `dist/`** para que la
  práctica de pronunciación funcione sin internet. El modelo de **síntesis** de voz
  KittenTTS2 (~9,4 MB) va embebido en el binario Rust (`src-tauri/src/voz.rs`,
  `include_bytes!`), no en `dist/`. Si quieres un instalador más ligero, quita `"modelos"`
  de `INCLUIR` en `tools/picto-tools/src/bin/preparar-dist.rs` (en la web el micrófono
  usaría el motor del navegador; en la app empaquetada el micrófono dejaría de funcionar).
- **Qué contenido va dentro del instalador** (`--nivel` de `tools/picto-tools/src/bin/preparar-dist.rs`).
  Estas cifras están medidas ejecutando el script, no estimadas:

  ```bash
  cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel completo   # el que compila Tauri: catálogo entero dentro
  cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel avanzado   # sin las imágenes del catálogo (~93 MB menos)
  cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel medio      # además sin el mapa del catálogo
  cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel basico     # paquete ligero (solo el Básico)
  ```

  | Paquete | Pictogramas | Modelo Vosk | `dist/` |
  |---|---|---|---|
  | Completo (**el del instalador**) | 14.096 | 32,9 MB | **157,7 MB** |
  | Avanzado | 1.985 | 32,9 MB | 64,4 MB |
  | Medio | 1.985 | 32,9 MB | 64,2 MB |
  | Básico | 225 | 32,9 MB | 51,7 MB |

  Se empaqueta el nivel **Completo** a propósito: la idea es que un niño pueda usar la app
  **sin internet sin límites** — ver y oír cualquiera de las ~11.400 palabras que la app sabe
  buscar. Dos motivos por los que el tamaño no es negociable aquí:

  - Tras la **E3 no hay MP3**: la voz la sintetiza el modelo **local KittenTTS2** dentro del
    dispositivo (en escritorio no se llama a `speechSynthesis` para no bloquear WebKitGTK; el
    modelo de `modelos/` es de *reconocer* el habla —Vosk—, no de sintetizarla). Lo que SÍ
    tiene que venir dentro son las **imágenes**: sin red, sin CDN.
  - `js/ui.js` (imagenPicto) siempre intenta primero `pictos/{id}_300.webp` y solo salta al CDN
    si ese fichero no está. Con el paquete Completo **no queda ninguna palabra sin imagen
    local**: comprobado sobre el `dist/`, los IDs que mencionan los vocabularios tienen su
    WebP (14.097 imágenes) y `fonemas.js` cubre los 13.545 textos que la app puede hablar.

  El precio es un instalador de unos **160 MB** (el `dist/` completo mide 157,7 MB medido
  con `preparar-dist`; el `.msi`/`.dmg` salen un poco por debajo). Si hace falta repartir la
  app en una red lenta, `--nivel avanzado` recorta solo las imágenes (64,4 MB).

---

### 15. Cómo se actualiza la app (y cómo cambiar la clave)

En **escritorio** el botón *Actualizar ahora* de Ajustes actualiza de verdad;
en **Android y en la web** abre el repositorio (Tauri no soporta updater en
móvil y el navegador se actualiza recargando). El flujo:

1. `tauri build` firma cada instalador (`createUpdaterArtifacts: true` +
   `TAURI_SIGNING_PRIVATE_KEY`) y deja un `<instalador>.sig` al lado.
2. El job **`actualizador`** de la CI junta instaladores + firmas con
   `tools/picto-tools/src/bin/generar-actualizador.rs` → `latest.json` (versión, fecha y una
   entrada por plataforma con `signature` y `url`).
3. Lo publica en la rama **`actualizaciones`** (raw.githubusercontent.com lo
   sirve como fichero estático; esa rama **no** dispara CI).
4. La app lo comprueba al abrir Ajustes → descarga, verifica la firma con el
   `.pub` de `tauri.conf` → `plugins.updater.pubkey` y reinicia.

**Cambiar la clave** (rotación): `cargo tauri signer generate -w ~/.tauri/…`,
subir el `.key` como secreto `TAURI_SIGNING_PRIVATE_KEY` (y la contraseña),
pegar el `.pub` en `tauri.conf → plugins.updater.pubkey` y regenerar el
`latest.json` (basta un push). **Si se pierde la clave o la contraseña, las
actualizaciones dejan de funcionar**: no se puede firmar nada nuevo.


## 📱 Android: por qué NO se usa el reconocimiento del navegador

**Síntoma:** al tocar el micrófono, la app se cierra sin aviso (vuelve al inicio
del móvil). **Diagnóstico** (logcat, verificado el08/12/2026 en un Redmi Android16):

```
E/chromium: Terminating render process for bad Mojo message:
  No binder found for interface media.mojom.OnDeviceSpeechRecognition
E/chromium: Terminating renderer for bad IPC message, reason 123
ActivityManager: Process com.franciscojavier.pictoamigos has died: fg TOP
```

**Causa:** Android WebView **sí declara** `webkitSpeechRecognition`, pero el
servicio de reconocimiento *on-device* **no existe en el WebView** (solo en
Chrome). Chromium lo toma como un mensaje IPC inválido y **mata el proceso**.

**Arreglo** (`js/mic.js`, `hayNavegador()`): si el user agent es Android,
`hayNavegador()` devuelve `false` → la práctica usa directamente **Vosk**
(modelo sin conexión incluido en el APK). No es una limitación de features: en
Android se usa el motor que **sí** funciona.

⚠ **No «arreglar» esto** volviendo a llamar a `SpeechRecognition` en Android:
no hay permiso ni servicio que lo salve, el proceso muere igual.

---

## ⚠ Reglas que no deben romperse

1. **Sonido obligatorio**: tocar cualquier pictograma o palabra debe pronunciarlo.
2. **Tarjetas redondeadas**: conservar `border-radius` en `.tarjeta`.
3. **Fondo claro y simple**, sin parpadeos, sin animaciones agresivas, sin autoplay de sonidos.
4. **Objetivos táctiles grandes**: mínimo 72 px de alto (`--tactil`).
5. **Contraste alto** en texto (`--tinta` sobre `--fondo`).
6. **Consistencia**: misma barra superior, mismo botón atrás, mismo estilo en todas las pantallas.
7. **No editar imágenes de ARASAAC**: solo se referencian por ID.
8. **Tras modificar cualquier fichero cacheado**, subir `CACHE_VERSION` en **PWA-OFFLINE** (`sw.js`), o los usuarios no verán el cambio.
   ⚠ El `activate` de `sw.js` solo debe borrar cachés `pictoamigos-v*` (versiones de la app):
   **nunca `pictoamigos-modelo`**, ahí vive la voz sin conexión de 34 MB que descargó el usuario.
9. **Tras añadir palabras o frases nuevas**, regenerar los fonemas de la voz local con
   `uv run --with kittenml python tools/fonemas.py` (**GENERADOR-DE-FONEMAS**) y, si cambian
   los datos de `js/data/`, regenerar `datos.json` + golden + wasm (ver AGENTS); después subir
   `CACHE_VERSION` en `sw.js`.
10. **Nunca castigar en la práctica de pronunciación**: si falla, burbuja «¡Otra vez!» y
    volver a pronunciar la palabra. Sin cruces rojas ni mensajes de error para el niño
    (los mensajes para el adulto van en el aviso flotante).
11. **Licencia**: los pictogramas son de ARASAAC (CC BY-NC-SA, no comercial). Mantener la atribución (ver README).
12. **La sección «Mi cuerpo y mi seguridad» permanece DESACTIVADA por defecto** (los dos
    interruptores de **PUERTA-DE-ADULTO** apagados) y solo un adulto puede activarlas.
    No cambiar ese comportamiento sin que lo pida un adulto responsable, y revisar siempre
    las imágenes con **REVISIÓN-DE-IMÁGENES**.
13. **El nivel de contenido arranca en Básico** y solo se cambia en Ajustes. Los ficheros
    `js/data/niveles-medio.js` y `js/data/catalogo.js` los genera
    **NIVELES-ARASAAC**: no editarlos a mano (se pisan al regenerar). El **Básico no debe
    perder sus WebP ni sus fonemas/voz** al cambiar los niveles: si se toca el empaquetado,
    comprobar que el paquete Básico sigue sonando sin internet.
14. **Las erratas de ARASAAC se corrigen en el generador**, en `CORREGIDOS`
    (por ID de pictograma) de **NIVELES-ARASAAC**, nunca en `pictos/nombres.jsonl` ni en
    `catalogo.js`: se pisan al regenerar. ARASAAC publica un pictograma llamado «:» (id
    3420), otro como «\`psicomotricidad» (id 6193) y la hora 23:15 como «23:!5h» (id
    39365). Esos nombres no se pueden escribir en el buscador y la voz local no los
    pronuncia, así que también se descarta cualquier nombre sin ni una letra ni un dígito.

---

## 🔄 Cómo fluyen los datos

```
index.html
   ├── css/styles.css ................ SISTEMA-DISEÑO
   └── js/
         ├── data/pictos.js .......... DATOS-PICTOGRAMAS  (palabra → ID ARASAAC)
         ├── data/niveles.js ......... DATOS-NIVELES      (qué se ve en el HOME)
         ├── data/frases.js .......... DATOS-FRASES       (frases de 3-4 palabras)
         ├── data/agendas.js ......... DATOS-AGENDAS-Y-CALMA (Fase C: agendas y emociones)
         ├── data/sonidos.js ......... SONIDOS-LOCALES    (vacío desde E3; E2 aplazada)
         ├── data/fonemas.js ......... GENERADOR-DE-FONEMAS (tokens KittenTTS2, generado)
         ├── data/niveles-medio.js ... DATOS-MEDIO        (palabras + niveles del nivel Medio)
         ├── data/catalogo.js ........ DATOS-CATALOGO     (vocabulario del buscador, Avanzado)
         ├── contenido.js ............ NIVEL-DE-CONTENIDO (Básico / Medio / Avanzado) + wasm
         ├── audio.js ................ MOTOR-DE-VOZ       (KittenTTS2 local / voz del dispositivo)
         ├── voz-worker.js ........... VOZ-LOCAL-WEB      (KittenTTS2 en WASM para la web)
         ├── mic.js .................. MICRÓFONO-PRACTICA (Vosk / Web Speech; comparador en Rust)
         ├── ui.js ................... COMPONENTES-UI     (tarjetas, botones, avisos, vibrar)
         ├── screens.js .............. PANTALLAS          (todas las pantallas)
         └── main.js ................. CONTROLADOR-PRINCIPAL (estado + navegación)

Imágenes: https://static.arasaac.org/pictograms/{ID}/{ID}_300.png  (y _500.png)
Voz:      KittenTTS2 local (app: ONNX en Rust; web: WASM si se elige «Voz local» o
          no hay voz del sistema) + Web Speech API opcional. SIN MP3.
          Los fonemas (es-419) están en js/data/fonemas.js.
Offline:  sw.js (caché de app e imágenes; el modelo de voz local web queda en caché aparte)
```

---

## 🧪 Cómo probar un cambio

```bash
cd "App Autismo"
python3 -m http.server 8137
# abrir http://localhost:8137/
```

Comprobaciones mínimas:
1. HOME → se ven todas las tarjetas con su pictograma.
2. Nivel → al tocar un pictograma **suena su palabra**.
3. Nivel → cada tarjeta tiene **botón de micrófono** (esquina superior derecha):
   - Acierto → animación «¡Muy bien!» + campanita.
   - Casi → burbuja «¡Otra vez!» y se vuelve a pronunciar la palabra.
   - Sin permiso / sin conexión → aviso para el adulto (nunca un error rojo para el niño).
4. Ajustes → aparecen *Botón de micrófono*, *Cuán estricto*, *Cómo escucha* y *Descargar voz sin conexión*.
5. Cabecera → la **casita** vuelve al menú principal (no hay gestos de deslizar).
6. Formar Frases → al tocar opciones suenan; al ordenarlas bien aparece **«¡Muy bien!»** y se lee la frase.
7. Ajustes → cambiar velocidad y probar la voz.
8. **Sección restringida**: en Ajustes los **dos interruptores** (Autocuidado · Temas sensibles)
   deben estar **apagados** por defecto; al encender uno aparece su **puerta de adulto**
   (pregunta): respuesta incorrecta → no se activa; correcta → aparece el rótulo
   «Sección activada por un adulto» y **solo** las tarjetas de ese grupo en el HOME.
   Apagarlos los oculta al instante.
9. **Créditos**: en Ajustes, el botón «Créditos y licencias» abre **PANTALLA-CREDITOS**
   con la autoría, la cita obligatoria de ARASAAC, las licencias de voz y la
   **SECCIÓN: CREDITOS-DE-IA**; el botón Atrás regresa a Ajustes (no al HOME).
10. Sin consola con errores rojos (pestaña *Console* del navegador).
11. Tras un cambio, recargar y comprobar que aparece (si un fichero cacheado no cambia, subir `CACHE_VERSION`).
12. **Escritorio (Tauri)**: `cd src-tauri && cargo build --release` compila sin errores y
    `./target/release/pictoamigos` abre la app con pictogramas, voz y micrófono funcionando
    (comprobar también que las imágenes de ARASAAC cargan: el CSP de `tauri.conf.json`
    debe incluir `https://static.arasaac.org`).
13. **Nivel de contenido**: al abrir la app por primera vez, Ajustes → Contenido muestra
    **Básico** marcado. Al elegir *Medio* aparecen en el HOME el rótulo «Más palabras
    (nivel Medio)» y sus 10 niveles, con sus imágenes y su voz; al elegir *Avanzado*
    aparece además la tarjeta **Buscar palabras** (buscar «coch» devuelve coches).
    Al cerrar y volver a abrir, el nivel elegido sigue memorizado; al volver a *Básico*
    el HOME queda exactamente como antes.

> Nota: para probar el micrófono sin voz real se puede sustituir `window.SpeechRecognition`
> por una clase falsa que llame a `onresult({results:[[{transcript:"palabra"}]]})`.

---

## 📁 Estructura completa

```
App Autismo/
├── index.html               NÚCLEO-HTML
├── manifest.json            PWA-IDENTIDAD
├── sw.js                    PWA-OFFLINE
├── README.md · AGENTS.md · SECURITY.md
├── audio/                   SONIDOS-LOCALES (vacío desde E3; LEEME.md)
├── docs/                    DOCUMENTACION.md · INVESTIGACION.md · capturas/
├── pictos/                  ARASAAC en WebP (14.079) + 5 de IA + 10 dedos + _500 para frases
│                            (ids.txt, nombres.jsonl, LEEME.txt)
├── escenas/                 imágenes de Formar Frases (f01.webp…f12.webp)
├── modelos/                 kitten-tts/ (KittenTTS2: onnx + estilo + vocab, ~9,4 MB)
│                            vosk-model-small-es-0.3.tar.gz (reconocimiento, 34 MB)
├── logica/                  lógica PURA en Rust (niveles, buscador, comparador,
│                            voz, atención) + tests y golden.json
├── wasm/                    puente wasm-bindgen (fuente) · js/wasm/ (build commiteado)
├── tools/
│   ├── fonemas.py           GENERADOR-DE-FONEMAS (espeak-ng es-419 → js/data/fonemas.js)
│   ├── generar-audios.py    GENERADOR-DE-AUDIOS (DORMIDO desde E3; E2 aplazada)
│   ├── generar-dedos.py     pictos de manos 1–10 para el modo Dedos
│   ├── generar-escenas.py   GENERADOR-DE-ESCENAS (SDXL/ComfyUI)
│   ├── generar-pictos-ia.py GENERADOR-DE-PICTOS-IA (5 pictos SDXL, ids 990000+)
│   ├── generar-iconos.py    ICONOS-DE-LA-APP (recibe PNG cuadrado; oficial: arcoíris)
│   ├── niveles-arasaac.py   NIVELES-ARASAAC (reparte el catálogo en 3 niveles)
│   ├── catalogo-arasaac.py  CATALOGO-ARASAAC
│   ├── descargar-pictos-arasaac.py  DESCARGA-ARASAAC (catálogo a WebP)
│   ├── preparar-pictos.py   GENERADOR-DE-PICTOGRAMAS (PNG → WebP)
│   ├── revision-cuerpo.py   REVISIÓN-DE-IMÁGENES
│   ├── picto-tools/         EMPACADO-TAURI en RUST (preparar-dist, generar-actualizador)
│   ├── datos-json.mjs / paridad.mjs  puente JS → Rust (datos.json y golden)
│   ├── build-wasm.sh        compila logica/ + wasm/ → js/wasm/
│   ├── medir-ci.sh · publicar-instaladores.sh · auditar-recorte.py
│   └── voces-ejemplo/ · referencia/ · referencias/ · revisión-cuerpo/ · relevancia.json
├── src-tauri/               EMPACADO-TAURI (Rust + Tauri v2)
│   ├── tauri.conf.json      ventana, CSP, iconos, bundle, updater
│   ├── capabilities/        permisos (incl. pantalla, imprimir, vibrar)
│   ├── src/                 main.rs · lib.rs · voz.rs (KittenTTS2 en ONNX)
│   ├── build.rs             plugins Android inline (imprimir, pantalla, vibrar)
│   └── gen/android/         proyecto Android + MainActivity y plugins Kotlin
├── dist/                    (generado por preparar-dist; no se sube a git)
├── css/styles.css           SISTEMA-DISEÑO
├── icons/                   ICONOS (icon-192, icon-512, favicon)
├── js/
│   ├── audio.js             MOTOR-DE-VOZ
│   ├── mic.js               MICRÓFONO-PRACTICA (4 subsecciones)
│   ├── contenido.js         NIVEL-DE-CONTENIDO (+ adaptador del wasm)
│   ├── voz-worker.js        VOZ-LOCAL-WEB (KittenTTS2 en WASM)
│   ├── wasm/                lógica Rust compilada (picto_logica.js/.wasm + origen.sha256)
│   ├── vendor/              vosk.js (VOZ-OFFLINE) · onnxruntime/ (web) · jsPDF (PDF)
│   ├── ui.js                COMPONENTES-UI (tarjetas, micrófono, vibrar…)
│   ├── screens.js           PANTALLAS (todas las pantallas y juegos)
│   ├── main.js              CONTROLADOR-PRINCIPAL
│   └── data/
│       ├── pictos.js        DATOS-PICTOGRAMAS (nivel Básico)
│       ├── cuerpo.js        DATOS-CUERPO-Y-SEGURIDAD (restringida)
│       ├── niveles.js       DATOS-NIVELES
│       ├── frases.js        DATOS-FRASES
│       ├── predictivo.js    DATOS-PREDICTIVO
│       ├── agendas.js       DATOS-AGENDAS-Y-CALMA (Fase C)
│       ├── niveles-medio.js DATOS-MEDIO (generado)
│       ├── catalogo.js      DATOS-CATALOGO (generado)
│       ├── sonidos.js       SONIDOS-LOCALES (vacío desde E3)
│       ├── fonemas.js       GENERADOR-DE-FONEMAS (generado)
│       └── version.js       VERSIÓN (la reescribe preparar-dist)
└── (servidor-https.sh/.bat/.py, LICENSE, rust-toolchain.toml…)
```

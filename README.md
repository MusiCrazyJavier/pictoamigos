> ## 🧪 ESTADO: **ALPHA** (versión de prueba, aún inestable)
> - ✅ Pictogramas con voz, niveles, formar frases, gestos, PWA, instaladores.
> - ✅ **Micrófono** de práctica disponible en el **navegador/PWA** y en la **app de escritorio**.
> - ⚠️ Puede haber cambios incompatibles entre versiones alpha: si algo se rompe,
>   avísame y lo arreglo (diagnóstico: `docs/DOCUMENTACION.md`).
>
> **Política de versiones:** mientras dure la alpha la versión será **0.x**
> (0.1.0, 0.2.0…); **la 1.0.0 se publicará cuando la considere madura y estable**.

---

## 🤝 Compromiso de esta app

**Soy un padre de un niño con autismo** y he desarrollado PictoAmigos para llegar a
otras familias con una aplicación **íntegramente gratuita y sin publicidad**.

Entiendo de primera mano las dificultades económicas que atraviesa la mayoría de las
familias en esta situación, y por eso **me comprometo públicamente** a que esta app:

1. **Será siempre gratuita.** No se venderá, no habrá versiones de pago ni compras
   dentro de la app.
2. **No llevará nunca anuncios.** La idea nació precisamente al comprobar que todas
   las apps que encontré mostraban publicidad: mi hijo, por sus características,
   hacía clic en los anuncios e instalaba otras aplicaciones, y a menudo topaba con
   contenido inadecuado para su edad. **Ese riesgo no existirá aquí.**
3. **No recogerá datos personales** de los niños ni los compartirá con terceros.
4. **Mantendrá la citación y la licencia** de sus recursos (pictogramas ARASAAC
   CC BY-NC-SA), tal y como se indica en *Créditos y licencias*.

> ⚠️ **Aviso importante — no soy profesional de la salud.** No soy psicólogo,
> logopeda, terapeuta ocupacional ni personal sanitario. PictoAmigos **no es un
> producto sanitario: no diagnostica, no trata y no sustituye en ningún caso el
> criterio de profesionales**. Es una herramienta de apoyo comunicativo que he ido
> desarrollando **únicamente a partir de los consejos de algunos profesionales con
> los que he tratado en el acompañamiento de mi hijo**. **Antes de usarla con un
> niño, consulta con su equipo terapéutico.** Si detectas un error o algo que pueda
> perjudicar a un usuario, escríbeme y lo corregiré con prioridad.

---

# 🧩 PictoAmigos — Pictogramas con voz para niños autistas

App de **comunicación aumentativa y alternativa (AAC)** pensada para niños con TEA:
niveles de pictogramas que **suenan al tocarlos** y una sección para **armar frases de 3 a 4 palabras**.
Funciona en **móvil, tablet y PC**, con **gestos** para moverse entre pantallas y **modo sin conexión**.

---

## ✨ Qué incluye

- **Pantalla de carga amable** al abrir: mientras llegan los pictogramas y el audio
  se prepara, se muestra un indicador (nunca más de 6 s; sin internet también sale).
- **Pictogramas incluidos en el paquete** (`pictos/`): salen al instante y
  **funcionan sin internet**. El instalador lleva el **catálogo completo de ARASAAC**
  (14.090 imágenes, 107 MB) y todos los audios (9.272 MP3), para que el niño pueda ver
  y oír cualquier palabra sin conexión. La versión ligera
  (`node tools/preparar-dist.mjs --nivel basico`) lleva 219 imágenes y 311 audios; en
  ese caso lo que falte se pide al CDN de ARASAAC (y se queda guardado) y, si no hay
  red, queda el texto.
- **HOME** con los niveles: Familia · Necesidades · Colores · Formas · Números · Animales · Comidas · Emociones · Ropa · Escuela + **Formar Frases**.
- **Cuánto contenido ve el niño** se elige en **Ajustes → Contenido** (*Básico · Medio · Avanzado*,
  por defecto Básico): **Medio** añade 10 niveles nuevos con las ~1.800 palabras más útiles del
  catálogo de ARASAAC (con su voz) y **Avanzado** añade un **buscador** con las ~7.200 restantes.
- **Cada pictograma se pronuncia** al tocarlo: la app incluye los audios en español de
  **todas** las palabras que puede mostrar el nivel Avanzado (**9.272 MP3**, generados con
  **Piper TTS**, voz neuronal), así que suenan aunque el dispositivo no tenga voces
  instaladas ni internet. En el navegador también puede usar la voz del dispositivo.
- **Micrófono en cada tarjeta** para practicar la pronunciación: el niño dice la palabra, la app la compara y, si acierta, sale una **animación de felicitación** («¡Muy bien!» con estrellas). Si falla, una burbuja suave «¡Otra vez!» y vuelve a pronunciar la palabra. **Nunca hay castigos ni errores en rojo.**
  - Dos motores: el del navegador (0 MB) y, si no hay internet o el navegador no lo permite, un **modelo pequeño sin conexión de 34 MB** incluido en `modelos/`.
  - Exigencia ajustable (Fácil / Normal / Estricto) en **Ajustes**.
  - **Tolerante a muletillas y variantes**: cuenta como acierto si el niño dice la
    palabra sola o acompañada (`el ocho`, `número uno`, `es un león`, `dame diez`),
    si devuelve la cifra (`8` = ocho) o un sinónimo (`pescado` = pez).
- **Formar Frases**: imagen + 3 o 4 palabras desordenadas → el niño las toca en orden (p. ej. *«El perro juega»*, *«El niño come dulces»*) y al terminar se lee la frase completa con un refuerzo positivo.
- **Gestos**: deslizar ← → cambiar de nivel/frase · deslizar desde el borde izquierdo = atrás · ratón y flechas del teclado en PC.
- **Tarjetas amigables** de esquinas redondeadas, fondos claros, sin parpadeos ni estímulos que distraigan.
- **PWA**: se instala como app en el móvil/tablet y funciona **sin internet** una vez usada.

---

## 🚀 Cómo ejecutarla

**Opción A — servidor local (recomendada):**

```bash
cd "App Autismo"
python3 -m http.server 8137
```
Abrir <http://localhost:8137/>

**Opción B — doble clic en `index.html`:**
todo funciona excepto el modo sin conexión (los navegadores exigen HTTP para eso).

**Para instalarla como app (móvil/tablet):**
abrir la URL en el navegador → menú → *«Instalar aplicación»* / *«Añadir a pantalla de inicio»*.

**Para publicarla:** subir la carpeta a cualquier hosting estático (GitHub Pages, Netlify, Vercel, un servidor del colegio). No necesita build ni base de datos.

---

## 🗂 Estructura y documentación

La documentación está pensada para **dar indicaciones a cualquier IA o persona**:
cada parte tiene un nombre de sección.

| Documento | Qué contiene |
|---|---|
| **`docs/DOCUMENTACION.md`** | Índice de secciones, recetas («añadir nivel», «añadir frase»), reglas y cómo probar. **Empezar aquí.** |
| **`docs/INVESTIGACION.md`** | Investigación aplicada: buenas prácticas AAC/TEA y dónde está cada decisión. |

```
index.html            NÚCLEO-HTML          manifest.json    PWA-IDENTIDAD
css/styles.css        SISTEMA-DISEÑO       sw.js            PWA-OFFLINE
js/audio.js           MOTOR-DE-VOZ         js/ui.js         COMPONENTES-UI
js/gestos.js          GESTOS-NAVEGACION    js/screens.js    PANTALLAS (4 pantallas)
js/main.js            CONTROLADOR-PRINCIPAL
js/data/pictos.js     DATOS-PICTOGRAMAS    js/data/niveles.js  DATOS-NIVELES
js/data/frases.js     DATOS-FRASES
audio/                MP3 de la voz (260)  pictos/         PICTOS ARASAAC (206)
modelos/              Vosk sin conexión    tools/           scripts de build
```

Ejemplo de petición de cambio:

> *«En la sección **DATOS-NIVELES** añade el nivel "Mascotas" con perro, gato, pez y mariposa;
> y en **DATOS-FRASES** añade la frase "El gato duerme".»*

---

## 🛠 Tecnología

- **HTML + CSS + JavaScript puro** (sin frameworks ni build) → fácil de modificar y de alojar.
- **Pictogramas**: ARASAAC (API pública `api.arasaac.org`), IDs verificados uno a uno.
- **Sonido**: Web Speech API (`speechSynthesis`) en español + campanita suave con WebAudio.
- **Offline**: Service Worker con caché de app y de imágenes.

---

## ⚖️ Licencia y atribución

**PictoAmigos es software libre y gratuito.** Licencia del código: **GNU GPL-3.0 o superior**
(texto completo en [`LICENSE`](LICENSE)). Puedes usarlo, estudiarlo, modificarlo y
redistribuirlo libremente, también gratuitamente, manteniendo la misma licencia.

⚠️ **Límite importante:** los **pictogramas son de ARASAAC** — © Gobierno de Aragón,
creados por **Sergio Palao**, licencia **Creative Commons BY-NC-SA**:

> *Autor pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC (BY-NC-SA). Propiedad: Gobierno de Aragón (España).*

Por eso la app **no puede usarse con fines comerciales** (venderla, monetizarla ni meterle
publicidad), hay que **citar siempre la fuente** y las obras derivadas se comparten con la
misma licencia. Ver `docs/INVESTIGACION.md` §5.

| Parte | Licencia |
|---|---|
| Código de la app | **GPL-3.0-or-later** (`LICENSE`) |
| Pictogramas ARASAAC | **CC BY-NC-SA** (no comercial + atribución + compartir igual) |
| Audios MP3 generados | derivados de las voces Piper (ver licencia de cada voz) |
| Piper TTS · Vosk · Vosk-Browser · espeak-ng | GPL-3.0 · Apache-2.0 · Apache-2.0 · GPL-3.0 |
| Créditos completos | **Ajustes → «Créditos y licencias»** en la app |

Al redistribuir la app, incluye este `README`, el `LICENSE` y no elimines la cita de ARASAAC.

---

## 🎙 Cambiar la voz de la app

La voz incluida se genera con **Piper TTS** (voz neuronal, gratuita y offline):

```bash
# 1) Escuchar las voces disponibles y elegir una
python3 tools/generar-audios.py --muestra
#    -> abre http://localhost:8137/tools/voces-ejemplo/index.html

# 2) Regenerar los 195 audios con la voz elegida
python3 tools/generar-audios.py --voz es_MX-claude-high

# 3) Ver las voces instaladas
python3 tools/generar-audios.py --listar-voces
```

Voces instaladas (5): `es_MX-claude-high` (masculina, calidad alta · **la actual**),
`es_MX-ald-medium`, `es_ES-davefx-medium`, `es_ES-sharvard-medium` (femenina España)
y `es_AR-daniela-high` (femenina Argentina, calidad alta).
La página de muestras incluye las palabras difíciles (rojo, cruz, gafas, pantalón…)
para comparar la pronunciación voz por voz.
Instalación de Piper y de más voces: cabecera de `tools/generar-audios.py`.

## 💥 Solucionar: «la app de escritorio se cierra sola (al pasar el ratón)»

En **Linux con Wayland** (Hyprland, GNOME Wayland…) el renderizador **DMABUF** de
WebKitGTK puede abortar el proceso de renderizado al repintar una tarjeta y la
ventana se cierra **sin aviso**. Desde la **v0.1.3** la app lo evita sola:
`src-tauri/src/lib.rs` exporta `WEBKIT_DISABLE_DMABUF_RENDERER=1` al arrancar.

- **No te afecta si usas la web/PWA**: el arreglo vive solo en el binario.
- Si te cerrara igual, prueba con el respaldo:
  ```bash
  WEBKIT_DISABLE_COMPOSITING_MODE=1 ./PictoAmigos_0.1.3_amd64.AppImage
  ```
- Para ver si hubo un cierre de este tipo: `coredumpctl list | grep -i picto`.

## 🧊 Solucionar: «la app de escritorio se traba en el primer clic»

**Causa real (diagnosticada con el indicador de la propia app):** el **AppImage no
incluía los plugins de audio de GStreamer** (`appsink`, `autoaudiosink`). Al pronunciar
un pictograma, WebKit intentaba montar la tubería de audio, no la encontraba y la
ventana **se congelaba** (log: `GStreamer element appsink not found` + `GLib-GObject-CRITICAL`).

**Solución aplicada:**

1. `src-tauri/tauri.conf.json → bundle.linux.appimage.bundleMediaFramework = true`
   → el AppImage empaqueta GStreamer (144 MB → **220 MB**; los `.deb`/`.rpm` siguen en
   38 MB porque usan el GStreamer del sistema, y el binario también).
2. Defensas añadidas en **MOTOR-DE-VOZ**: en escritorio jamás se usa la voz del
   sistema, la campanita es un WAV embebido y el micrófono tiene timeout de8 s.

**Si recompilas el AppImage en Arch/Linux** necesitas `patchelf` y la ruta de helpers:

```bash
export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"   # patchelf en ~/.local/bin
export GSTREAMER_HELPERS_DIR=/usr/lib/gstreamer-1.0     # ruta de tu distro
cargo tauri build
```
(En Ubuntu/Debian ya vienen instalados: por eso la CI de GitHub no fallaba.)

**Diagnóstico:** si vuelve a fallar algo, aparece una **línea gris abajo a la izquierda**
con el paso exacto (`ERROR: …`), y los errores de JS también se imprimen en consola.

**Lentitud en el primer clic (arreglada en 0.1.5):** además de lo anterior, el
**AppImage seteaba un `PYTHONHOME` roto** (Python sin stdlib) que hacía morir a
`gst-plugin-scan` y obligaba a reescanear los plugins de GStreamer **en cada uso**.
Se elimina esa variable al arrancar (`src-tauri/src/lib.rs`) y ahora la app
**precarga los MP3 y calienta el reproductor al abrirse** (`Voz.precargar()`), de
modo que el escaneo de ~6 s ocurre mientras el niño mira la pantalla:
**clic → sonido ≈ 65 ms** (antes, 9–10 s).

## 🎤 Práctica de pronunciación (micrófono)

**Dónde funciona:**

| Versión | Micrófono | Voz al tocar |
|---|---|---|
| **Navegador / PWA** (móvil, tablet, PC) | ✅ funciona | ✅ |
| **App de escritorio** (Tauri: exe, deb, AppImage) | ✅ funciona (desde 0.1.4) | ✅ |

**Cómo se arregló en la app de escritorio (0.1.4):** la causa era la **CSP** del
paquete: sin `'unsafe-eval'` el motor de reconocimiento (Vosk) **no podía arrancar**
y la promesa nunca respondía («Escuchando…» para siempre). Está añadido en
`src-tauri/tauri.conf.json`. Además, el modelo (34 MB, integrado) se le pasa a Vosk
por su **URL directa** dentro del paquete. Diagnosticado paso a paso con la línea
`#diagnostico` de la app.

**Cómo se usa la práctica (en el navegador):**
1. Pulsa el **micrófono** de la tarjeta (permiso del navegador la primera vez).
2. Di la palabra → si acierta: animación **«¡Muy bien!»**; si no: burbuja **«¡Otra vez!»**
   y se vuelve a pronunciar la palabra.
3. **Ajustes** → interruptor del micrófono · exigencia (Fácil/Normal/Estricto) ·
   motor (Automático/Navegador/Sin conexión) · descarga de la voz sin conexión (34 MB).

**El modelo de voz ya viene integrado**: `modelos/vosk-model-small-es-0.3.tar.gz` (34 MB)
va dentro del paquete (`dist/`), así que **no hace falta descargar nada**: Ajustes debe
indicar *«Voz sin conexión: lista»*. Si dice «sin descargar», es que la comprobación
falló (mira `Mic.estadoModelo()` en **MICRÓFONO-PRACTICA**).

**Peso añadido:** `modelos/vosk-model-small-es-0.3.tar.gz` (34 MB) + `js/vendor/vosk.js` (5,6 MB).
Si no quieres la práctica sin conexión, puedes borrar `modelos/` y `js/vendor/`: el resto de la app
funciona igual y el micrófono usará el motor del navegador.

## 🔒 Sección «Mi cuerpo y mi seguridad» (desactivada por defecto)

Contenido de apoyo para el trabajo que hacen **familias, maestros y terapeutas** con niños
con TEA: nombres del cuerpo, higiene, público/privado, límites y pubertad.

- **No aparece en la app** hasta que un adulto lo active. En **Ajustes** hay **dos
  interruptores independientes** (ambos apagados por defecto), cada uno con su
  **puerta de adulto** (pregunta matemática):
  1. **Autocuidado: Mi cuerpo y Higiene** → vida diaria; las guías lo dan para uso
     independiente con agendas visuales (CHOP, Vanderbilt VKC).
  2. **Temas sensibles: privacidad, límites y pubertad** → para trabajar **con un adulto**.
- Al activar uno, **solo aparecen sus tarjetas** al final del HOME (con el rótulo
  «Sección activada por un adulto»). Apagar es inmediato y se guarda por dispositivo.
- Sub-niveles: **Mi cuerpo** (20) · **Higiene** (12) → grupo *autocuidado*;
  **Público y privado** (12) · **Límites y seguridad** (14) · **Pubertad** (13) → grupo *sensibles*.
- **Antes de usarla**: revisa las imágenes con un adulto →
  `python3 tools/revision-cuerpo.py` → `http://localhost:8137/tools/revision-cuerpo/index.html`
- Por qué está así y con qué criterios se diseñó: `docs/INVESTIGACION.md` §4bis
  (guías de CHOP, Autismo España, Vanderbilt VKC, Davies et al., Be Safe…).

## 📦 Instalar sin depender del navegador (Tauri)

La app es 100 % web, pero se puede **empaquetar como programa de escritorio** con
**Tauri v2**: usa el WebView del sistema (no lleva Chrome dentro) → binarios de
**5–15 MB** en vez de ~180 MB de Electron.

| Plataforma | Comando | Resultado |
|---|---|---|
| **Linux** | `cd src-tauri && cargo build --release` | `src-tauri/target/release/pictoamigos` |
| **Instaladores** (deb/AppImage/msi/dmg) | `cargo install tauri-cli` y luego `cargo tauri build` | `src-tauri/target/release/bundle/` |
| **Android** | `tauri android build --target aarch64 --apk` (o bajarlo del release) | `.apk` |
| **iOS / macOS** | requiere un Mac con Xcode | `.ipa` / `.dmg` |

- En desarrollo: `python3 -m http.server 8137` y `cargo tauri dev` (abre la app apuntando a ese servidor).
- Antes de compilar, `tools/preparar-dist.mjs` crea `dist/` con **solo** lo necesario
  (incluidos los MP3 y el modelo de voz de34 MB → **funciona sin internet**).
- **Sobre la voz en las apps de escritorio:** ninguna usa los modelos de voz de Chrome.
  Aquí se usa la **voz incluida (MP3 de Piper)** + la **voz del sistema** + **Vosk**
  para el micrófono, así que todo funciona **sin conexión** en Tauri.

### 📱 Android (APK)

La app ya se compila para Android y la **CI publica el APK en cada release**.

**Instalar desde el release** (lo más fácil):

1. Entra en **Releases** de GitHub y descarga `PictoAmigos_*_arm64.apk`.
2. Cópialo al móvil y **tócalo** (ha de permitir *«instalar de orígenes
   desconocidos»* para el gestor de archivos que lo abra).
   - Alternativa con el móvil conectado por USB:
     `adb install -r PictoAmigos_*_arm64.apk`

**Requisitos:** Android7.0 o superior (minSdk24) · arquitectura **arm64**
(la inmensa mayoría de móviles actuales). Pesa ~250 MB porque lleva **todo
el contenido dentro** (catálogo completo +9.272 audios + modelo de voz),
para que funcione sin internet.

**Compilarlo en local:**

```bash
# una sola vez: SDK/NDK + proyecto Android
cargo tauri android init --ci          # crea src-tauri/gen/android/ (versionado)
# en cada cambio
tauri android build --target aarch64 --apk
# sale en: src-tauri/gen/android/app/build/outputs/apk/...
```

Detalles y requisitos exactos (JDK21, NDK27, plataforma37.0): **receta14** en
`docs/DOCUMENTACION.md`.

> ⚠️ **Micrófono en Android:** funciona con el motor sin conexión (Vosk). El
> reconocimiento del navegador **no se usa a propósito**: en el WebView de
> Android mata el proceso (ver `docs/DOCUMENTACION.md`).

### Otras opciones valoradas

| Opción | Tamaño | Notas |
|---|---|---|
| **PWA** (ya incluida) |0 MB | Se instala desde el navegador en Android/iOS/Windows |
| **Electron** | ~180 MB | Máxima compatibilidad, más pesado |
| **PWABuilder** | — | Genera un APK desde la PWA sin compilar |
| **Capacitor** | — | Para publicar en App Store / Play Store |

## 📜 Créditos y licencias

En **Ajustes → «Créditos y licencias»** (último botón) está la pantalla **PANTALLA-CREDITOS**:

- **Autoría:** Francisco Javier Fuentes Rodriguez.
- **Pictogramas:** cita obligatoria de ARASAAC (CC BY-NC-SA) con enlaces.
- **Voz:** Piper TTS y licencias de cada voz.
- **Modelos de IA:** los que usa la app (Piper TTS, Vosk/Kaldi, Vosk-Browser) y los
  usados para crearla (MiMo, OpenCode).
- Otras herramientas (ffmpeg, espeak-ng).

## 🔊 Solucionar: «no se escucha la voz»

La app tiene **dos fuentes de voz** y elige sola la que funcione:

1. Entra en **Ajustes** (icono de engranaje) y mira la línea *«Origen de la voz»*:
   - *«Este dispositivo no tiene voces en español»* → se usarán los MP3 incluidos (correcto).
   - *«Este dispositivo tiene N voces»* → puedes cambiar entre **Voz de la app** y **Voz del dispositivo**.
2. Comprueba que no esté en silencio el navegador ni el equipo, y que **Ajustes → Pronunciar al tocar** esté activado.
3. Si añadiste palabras nuevas sin regenerar los audios, ejecuta:
   ```bash
   python3 tools/generar-audios.py     # necesita espeak-ng y ffmpeg
   ```
4. Tras cualquier cambio, recarga con **Ctrl+F5** (o vacía la caché del navegador).

## 🎙 Solucionar: «el micrófono no me oye» o «siempre dice ¡Otra vez!»

Antes de culpar a la app, comprueba **qué micrófono está usando** (es la causa
más frecuente y la encontramos en las pruebas):

1. **Diademas / auriculares con micrófono**: muchas envían **silencio o ruido**
   cuando el cable/muesca no está bien, o el sistema las elige por defecto y
   dejan de hablar. Prueba con el **micrófono del portátil o la webcam**: si con
   ese sí reconoce, el problema es la diadema, no la app.
2. **Elegir el micrófono**: en Chrome/Edge, icono del **candado/cámara** en la
   barra de direcciones → *Microfono* → elegir el dispositivo correcto → recargar.
3. **Mira qué oyó la app**: al fallar muestra el aviso **«Te oí: "…"»**.
   - Sale vacío o basura → el micrófono no capta (paso 1–2).
   - Sale la palabra casi bien pero falla → baja la **Exigencia** en Ajustes.
4. Di la palabra **después** de que se apague el icono de escucha, cerca del
   micrófono y a una velocidad normal.

## 🧪 Comprobación rápida

1. HOME → tarjetas con imagen.
2. Tocar un pictograma → **suena la palabra**.
3. Deslizar en un nivel → siguiente/anterior nivel; borde izquierdo → atrás.
4. Formar Frases → tocar palabras (suenan) → ordenarlas → **«¡Muy bien!»** y frase leída.
5. Ajustes → velocidad de voz y prueba.
6. Sin errores en la consola del navegador.

---

## 🗓 Siguientes pasos sugeridos

Fotos personalizadas por la familia, tablero libre tipo PECS, agenda visual de rutinas,
modo terapeuta con métricas, más idiomas y **validación con niños y terapeutas** (imprescindible).
Detalles en `docs/INVESTIGACION.md` §4.

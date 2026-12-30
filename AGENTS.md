# AGENTS.md — PictoAmigos

Guía para quien toque el código (humano o IA). Si descubres una regla nueva
que vaya a seguir valiendo, **añádela aquí**: este fichero existe para que
estos detalles no se pierdan entre sesiones.

---

## 1. Qué es y qué NO se toca

**PictoAmigos**: app de comunicación aumentativa y alternativa (AAC) para
niños con TEA. Español, gratuita, sin anuncios **para siempre**.

| Regla inamovible | Detalle |
|---|---|
| Sin datos personales | Nada de nombres, edades, grabaciones ni cuentas. Los ajustes viven en `localStorage` del dispositivo. |
| Sin recolección | Ni analytics ni telemetría. La versión web guarda **solo** en el dispositivo. |
| Cita ARASAAC | Se preserva siempre: pictogramas CC BY-NC-SA, código GPL-3.0-or-later. |
| **No borrar pictogramas** | Si una palabra sobra de una lista, se quita de la lista; el picto **sigue en el catálogo** (búsqueda y `idDe`). |
| Versión beta | Mientras dure, la versión es `0.x` (pasó de alpha a beta el24/12/2026). La `1.0.0` será el primer release maduro. |

### Preferencia de arquitectura: RUST PRIMERO

El autor prefiere que **se trabaje mayormente en Rust**. Al añadir algo, en
este orden:

1. **Lógica pura** (reglas de un juego, selección, recuento, validación,
   datos, comparación) → en el crate **`logica/`**, con sus tests. En JS se
   queda **solo** el pintado y los eventos (DOM).
2. **Web**: `logica/` se compila a **WASM** (`js/wasm/`, commiteado y con su
   sello `?v=`); es el MISMO código que corre en la app.
3. **App**: lo que toca el sistema (voz, impresión, pantalla, ficheros) →
   **comando Tauri** en `src-tauri/` (o plugin Kotlin para Android). Nada de
   lógica de negocio escondida en el JS de una pantalla.
4. **Al cambiar Rust**: regenera oro y wasm
   (`node tools/datos-json.mjs && node tools/paridad.mjs && cargo test
   --manifest-path logica/Cargo.toml && bash tools/build-wasm.sh`) y commitea
   `js/wasm/`, o el job `logica` de la CI falla.

**Excepción razonable**: lo que va pegado al DOM (transiciones, animación de
un giro, pintar una rejilla) puede quedarse en JS — pero las REGLAS (¿ha
ganado?, ¿es pareja?, ¿está completo?) en Rust. **Estado actual**: los juegos
nuevos (Memorama, Puzzle, Letras) tienen sus reglas todavía en JS por
rapidez; moverlas a `logica/` es un **pendiente**. **Ejemplo de referencia para hacerlo bien**: el ejercicio Atención (v0.3.17) — reglas en `logica/src/atencion.rs` con pruebas, puente en `wasm/src/lib.rs`, `js/wasm/` regenerado y solo el DOM en `js/screens.js`.

---

## 2. Idioma: español de México

La app está **en español de México**. **La voz es el modelo LOCAL KittenTTS2**
(ONNX int4, ~9,4 MB embebido en el binario de la app; en la web el mismo
modelo se puede cargar en WASM ~23 MB si se elige «Voz local» o si no hay voz
del sistema). **No hay MP3 en la app**: `js/data/sonidos.js` está **vacío
desde la E3** y la voz se sintetiza en el dispositivo con los fonemas de
`js/data/fonemas.js`. La Fase E2 (excepciones con audios pregrabados) está
**APLAZADA** y `tools/generar-audios.py` queda **dormido** (no es la voz
actual; las grabaciones históricas de Piper TTS se retiraron). Si añades
palabras al vocabulario, regenera los fonemas:
`uv run --with kittenml python tools/fonemas.py`.

- **NO** se usan `os`, `vosotros`, `vuestro` → el plural de tú es **`ustedes`**.
- Tercera persona del plural → **`ellos`**.
- Los **identificadores** del catálogo siguen siendo los de ARASAAC (España):
  **no se renombran** (eso es un cambio transversal pendiente: ver sección 7bis
  de `docs/DOCUMENTACION.md`, la idea del menú de idioma).
- Las palabras se comprueban con `Contenido.idDe()` y con `HTTP 200` sobre
  `pictos/<id>_300.webp`.

---

## 3. Versión y release (aquí se rompió ya una vez)

**Fuente única de verdad:** `src-tauri/tauri.conf.json` → `"version"`.

| Fichero | Quién lo escribe |
|---|---|
| `src-tauri/tauri.conf.json` (versión + sello `index.html?v=`) | a mano, al subir versión |
| `src-tauri/Cargo.toml` | a mano, al subir versión (es uno de los «4 sitios») |
| `js/data/version.js` (`window.__VERSION__`) | lo reescribe `tools/picto-tools/src/bin/preparar-dist.rs` al compilar |
| `src-tauri/src/lib.rs` (build-stamp) | lo escribe `preparar-dist` → **revertirlo antes de commitear** para no ensuciar el diff |

**Actualizador («Actualizar ahora»)**: la clave de firma vive **fuera del repo**
(`~/.tauri/pictoamigos.key` + `.pass`) y como secretos `TAURI_SIGNING_PRIVATE_KEY` +
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; el `.pub` está en `tauri.conf →
plugins.updater.pubkey`. **`bundle.createUpdaterArtifacts` tiene que ser `true`**: si
no, `tauri build` no escribe los `.sig` y no hay actualización (su default es `false`).
El manifiesto `latest.json` lo genera la CI (job `actualizador` →
`tools/picto-tools/src/bin/generar-actualizador.rs`) y sale en la rama **`actualizaciones`** — no se toca a
mano. Si se pierde la clave o la contraseña, **dejan de funcionar las actualizaciones**.

**Nunca** se escribe la etiqueta del release a mano en
`.github/workflows/build.yml`: `tagName`/`releaseName` salen del paso
«Leer versión» (lee `tauri.conf.json`). Estuvo hardcodeada a `v-app-v0.2.2`
y los binarios de la 0.2.3 se subieron al release viejo.

**Texto del borrador del release**: el `releaseBody` de
`.github/workflows/build.yml` es lo que se ve en el borrador hasta que corre
«Notas del release». Tiene que reflejar la app REAL (voz local **KittenTTS2**
embebida, sin audios pregrabados; catálogo completo de ARASAAC). No copiar
textos de versiones antiguas ni mencionar tecnologías retiradas.

**Assets del release** (los nombra `tools/publicar-instaladores.sh`):

```
1-…-Windows.exe   2-…-Windows.msi   3-…-Android.apk   4-…-Linux.AppImage
5-…-Linux.deb     6-…-Linux.rpm     7-…-macOS.dmg     8-….tar.gz
```

GitHub ordena por nombre, por eso mandan los números. **Windows primero,
Android después, el resto al final.** El paso «Notas del release» reescribe
el cuerpo con **solo las diferencias** con la versión anterior (nada estático
largo) y compara contra **`$GITHUB_SHA`**, nunca contra `$TAG`: un release en
**borrador todavía no tiene tag en git**, el `compare` daba 404 y las notas
salían con el JSON del error. Publicar (`--draft=false`) crea el tag.

**Publicar el release ES PARTE del flujo** (comprobado el21/12/2026 con la0.3.7):
la CI crea el release **en borrador**, y sin publicarlo el botón **«Actualizar
ahora» NO funciona**, aunque `latest.json` ya diga la versión nueva:

1. subir la versión en **los4 sitios**: `src-tauri/tauri.conf.json` (la fuente
   de verdad), `src-tauri/Cargo.toml`, `js/data/version.js` (Pages sirve la
   raíz del repo: sin esto la web se queda en la vieja) y la URL con sello
   `index.html?v=…`;
2. esperar la build (crea el borrador con los8 assets y publica
   `latest.json` en la rama `actualizaciones`);
3. **`gh release edit v-app-vX.Y.Z --draft=false`** — sin esto, las URLs de
   descarga de `latest.json` dan **404** y la **API de releases** (que es la
   que consulta la web y Android) **no ve los borradores**;
   · y **actualizar los botones de descarga** de `README.md` y `README.en.md`
     a la nueva versión (las URLs llevan `v-app-vX.Y.Z/…-X.Y.Z-…`). La página
     **`docs/descargar.html`** no se toca: consulta `/releases?per_page=10` y
     coge la primera publicada (prerelease incluida), porque
     `/releases/latest/download/...` NO sirve aquí (todos los releases son
     pre-release y los assets llevan número y versión);
   · **Fastlane** (`fastlane/metadata/android/{es-MX,en-US}/changelogs/`):
     añadir el changelog con el `versionCode` de Android (p. ej. `3030.txt`);
   · **AUR** (si el paquete ya está publicado): subir `pkgver`, los dos
     `sha256` de `packaging/aur/PKGBUILD` y regenerar `.SRCINFO`;
4. comprobar: `latest.json` responde200, **las6 URLs de plataformas200** y
   **la firma verifica** — la clave pública está en
   `tauri.conf → plugins.updater.pubkey` (¿coincide con `~/.tauri/*.pub`?):
   `base64 -d` la firma de `latest.json` → `.minisig` y
   `minisign -Vm <instalador> -x … -P <token>` → *«Signature … verified»*.
   Eso es EXACTAMENTE lo que hará la app al pulsar el botón.

**Dos CI del mismo workflow corriendo a la vez se pisan**: las serializa el
`concurrency: pictoamigos-build` del workflow (sin `cancel-in-progress`), pero
**antes de empujar un cambio mira `gh run list`** y espera a que termine la
anterior si va a tocar el release.

---

## 4. Estructura del código

```
index.html            carga de scripts en orden
js/main.js            arranque, navegación, ctx.irA(pantalla, datos)
js/screens.js         TODAS las pantallas (home, nivel, frases, catalogo,
                      pizarra, imprimir, agendas, emociones, herramientas,
                      memorama, puzzle, letras, atencion, abecedario,
                      ajustes, creditos)
js/contenido.js       niveles, vocabulario(), idDe(), buscar(), SIN_PICTO,
                      y además MODO (alumno/docente) y DENSIDAD de tarjetas
                      (las3 preferencias que viven en localStorage)
js/ui.js              tarjetaPictograma(), boton(), imagenPicto(), avisos, vibrar()
js/audio.js           Voz: hablar(), hablarSecuencia() (palabra por palabra) y el origen
                      «kitten» (voz local con el modelo empaquetado, Fase E)
js/mic.js             práctica de pronunciación (comparador en Rust/WASM; Vosk o Web Speech)
js/voz-worker.js      KittenTTS2 en WASM para la web (E3-web)
js/data/*.js          niveles (+ CAMPOS FORMATIVOS de la SEP), frases,
                      pictos (ids), predictivo, sonidos (vacío desde E3),
                      fonemas (tokens KittenTTS + PORTADORES), agendas (Fase C)…
css/styles.css        todo el CSS, con secciones A)…N) comentadas
logica/                puerto a Rust de la lógica PURA (Fase R1): niveles,
                       buscador y comparador de voz. Se testea contra un oro
                       generado por tools/paridad.mjs con el JS real; la web
                       LO CONSUME ya como WASM (`js/wasm/`, commiteado). Además, Fase R4:
                       `voz.rs` trocea las frases y conserva la decisión de MP3
                       (sin uso hoy: SONIDOS vacío); `atencion.rs` = reglas de Atención.
wasm/ + js/wasm/       puente wasm-bindgen y su build commiteado (R1 y R4).
tools/picto-tools/     herramientas en RUST (Fase R3): preparar-dist y
                       generar-actualizador (cargo run; ver comandos abajo)
tools/*.py|.mjs|.sh   el resto de generadores (audios, pictos, escenas, release)
                       y los que EJECUTAN JavaScript (datos-json, paridad):
                       esos no se pueden portar, necesitan el motor de JS
docs/DOCUMENTACION.md recetas paso a paso (añadir nivel, cambiar voz…)
docs/DIFUSION.md      canales de difusión y textos listos (ARASAAC, IzzyOnDroid, AUR…)
docs/pr/*.md          borradores de PR para awesome-accessibility y awesome-autism-tech
docs/descargar.html   página de descargas dinámica (última release vía API de GitHub)
docs/capturas/        18 capturas del README (390×844, todo activo)
fastlane/metadata/android/{es-MX,en-US}/  metadatos de tienda (F-Droid / IzzyOnDroid)
packaging/aur/        PKGBUILD + .SRCINFO de pictoamigos-bin (AUR)
README.md · README.en.md  README en español y resumen en inglés (botones de descarga con la versión actual)
```

**Convención:** cada bloque relevante lleva un comentario
`/* SECCIÓN: NOMBRE-DE-GUIONES — qué hace */` (hay ~40). Al añadir código
nuevo, **usa la misma convención** y agrégala a la lista de
`docs/DOCUMENTACION.md`.

Contenido por niveles:
- `js/data/niveles.js` → Básico
- `js/data/niveles-medio.js` → `NIVELES_MEDIO` + `NIVELES_AVANZADO`
- `js/data/cuerpo.js` → «Mi cuerpo y mi seguridad» (puerta de adulto)
- `js/contenido.js` → `nivelesExtra()` suma los extra; `vocabulario()` es la
  lista maestra con la que se valida todo

---

## 5. Comandos

```bash
# Servidor de pruebas (raíz del repo)
python3 -m http.server 8138 --bind 127.0.0.1

# Sintaxis (¡NUNCA py_compile sobre JS!)
node --check js/screens.js
python3 -c "s=open('css/styles.css',encoding='utf-8').read(); print(s.count('{')==s.count('}'))"

# Empaqueta para la web / escribe version.js y el build-stamp
cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel basico

# Audios — DORMIDO desde la E3: la app habla con KittenTTS (modelo local) y
# sonidos.js está vacío. Solo si se decide volver a MP3 pregrabados.
#   python3 tools/generar-audios.py --listar-voces
#   python3 tools/generar-audios.py --solo "ustedes"   # y la entrada a mano

# Assets del release (renombrar/subir; --probar solo pinta)
bash tools/publicar-instaladores.sh --probar

# Escenas de Formar Frases (SDXL vía ComfyUI; modelo FUERA del repo)
python3 tools/generar-escenas.py            # solo genera las que faltan
python3 tools/generar-escenas.py --todo     # las rehace todas
python3 tools/generar-escenas.py --lista    # qué escenas hay
```

**CI:** tarda **15–50 min**. Vigilar en segundo plano y **no** hacer polling:

```bash
gh run watch <id> --repo MusiCrazyJavier/pictoamigos --exit-status
```

**Paridad del port a Rust (Fase R1)** — si cambias la lógica de `js/contenido.js`
o de la sección COMPARADOR de `js/mic.js`, o los datos de `js/data/`, regenera
y commitea el oro (si no, el job `logica` de la CI falla):

```bash
node tools/datos-json.mjs     # js/data/*.js → logica/src/datos/datos.json
node tools/paridad.mjs        # ejecuta el JS real → logica/tests/golden.json
cargo test --manifest-path logica/Cargo.toml    #6 atención +5 paridad +4 voz =15
bash tools/build-wasm.sh      # Rust → js/wasm/ (lo consumen la app y la web)
```

**El WASM se commitea** (Pages sirve la raíz del repo y la app lo empaqueta):
si cambias Rust, hay que regenerarlo y commitear `js/wasm/`, o el job `logica`
de la CI falla con «js/wasm/ está desfasado». La CLI `wasm-bindgen` debe
tener la MISMA versión que `wasm/Cargo.toml` (está fijada a0.2.129).

### Límites de GitHub y reglas para no pasarnos

El repo es **público** → Actions es **gratis e ilimitado** (no hay minutos que
agotar). Sí hay límites duros que nos podrían romper la CI. Consumo real:

```bash
bash tools/medir-ci.sh
```

| Límite | Valor | Cómo lo respetamos |
|---|---|---|
| Minutos de Actions | **gratis e ilimitado** (repo público) | nada que vigilar |
| Trabajos concurrentes | 20 (5 macOS) | matriz con `max-parallel: 1` y `concurrency: pictoamigos-build` en el workflow → **una build a la vez**, la otra espera |
| Duración | 6 h por job · 35 días por run | builds de ~40 min |
| **Artefactos** | **500 MB** (plan Free) | retención de **1 día** (instaladores) y 7 (APK). A14 días acumulábamos **140 GB** vivos → limpiado con `gh api -X DELETE repos/…/actions/artifacts/<id>` (175 borrados el19/12); medir con `tools/medir-ci.sh` (revisarlo de vez en cuando: el24/12/2026 había **60 GB** vivos y se borraron49 GB — los de antes de que existiera la retención) |
| Assets de release | **sin límite total** (2 GiB por fichero, 1000 por release) | ~15 GB en 11 releases: sin problema |
| API con el token | 1.000 peticiones/hora | `publicar-instaladores.sh` hace ~30 llamadas por build |
| CodeQL · Dependabot · Secret scanning | activados | avisos: `gh api repos/…/code-scanning/alerts?state=open` (o la pestaña Security) |

**Reglas nuestras:**

1. **Un push por sesión de trabajo**: agrupar los cambios; **no** empujar para
   «reintentar» la CI — se vigila con `gh run watch`.
2. **Los docs solos no compilan**: el workflow ignora `**.md`, `docs/**` y
   `LICENSE` (`paths-ignore`). Si hay que saltárselo en un push de código,
   `[skip ci]` en el mensaje del commit.
3. **Nunca dos builds a la vez**: las dos suben instaladores al MISMO release
   y se pisan (ya pasó). El `concurrency` las serializa; aun así, mirar
   `gh run list` antes de empujar.
4. **CodeQL en verde**: si sale un alerta, se arregla (o se descarta con
   motivo justificado), no se ignora.

---

## 6. Cómo verificar (no dar nada por bueno sin medirlo)

1. **Mide en el navegador**, no supongas. Si el navegador de `browse` está
   conectado: `tools.browse.emulate({ tab, viewport: { width, height } })`
   con móvil (`390×844`) y apaisado (`844×390`); las pantallas tienen que
   caber sin doble scroll.
   **Si NO está conectado** (`browse.status()` lo dice): andamio con un
   `iframe` del tamaño exacto servido por `python3 -m http.server 8138` y
   medir con `tools.browser.evaluate`/`frames` (así se midió la maqueta de
   los juegos). Borrar el andamio antes de commitear.
2. **Capturas**: `tools.browse.screenshot({ tab, selector })` (fuerza el
   repintado) — ojo: las capturas pueden salir ANTES de que termine de pintar
   un `background-image`; con esperar1–6 s se ve el estado real.
3. **Consola limpia**: `tools.browse.console({ action: "start"|"read", tab,
   errorsOnly: true })` → **0 errores**.
4. Comprueba ids con `Contenido.idDe("palabra")` + `fetch` con `HTTP 200`.
5. Las pruebas de los juegos se hacen **jugando**: clic real en el tablero y
   comprobar la clase resultante (`.elegida`, `.acertada`, `.pareja`), no solo
   que el elemento exista.
6. **Capturas del README** (`docs/capturas/NN-*.png`): TODAS en **vista de
   celular 390×844** y con la configuración activa (**contenido Avanzado** +
   **todas las secciones de adulto**: Mi cuerpo e Higiene, Público y privado,
   Límites y seguridad, Pubertad y Emergencias). Son 18: 01 Inicio, 02 Ajustes,
   03 Formar Frases, 04 Comunicación, 05 Pizarra, 06 Imprimir 3×4, 07
   Abecedario, 08 Memorama, 09 Puzzle, 10 Busca la letra, 11 Atención, 12
   Emociones, 13 Herramientas, 14 Créditos, 15 Buscar palabras, 16 Agendas
   («Primero – Después»), 17 Agenda abierta (Rutina de la mañana con 1 paso
   hecho), 18 Editor de agenda. Se generan con
   el servidor local y un iframe de 390×844 (barras de scroll ocultas),
   recortando a 390×844. Si se actualiza una captura, mantener el mismo tamaño
   y estado (la versión visible en la cabecera es la actual).

---

## 7. Trampas conocidas (ya mordieron)

- **Doble scroll en Ajustes**: `.vista` necesita `position: relative`; sin él
  los `<input>` de1×1 px de los interruptores se posicionan contra el
  documento y se escapan del recorte.
- **`cs.text-align`** en JS se lee como resta (`cs.text - align`) →
  `cs["text-align"]`.
- **WebKitGTK no respeta bien `backface-visibility` con `z-index: auto`**: en
  el Memorama, en la app Linux la cara de atrás seguía tapando a la de frente
  al girar y no se veía el picto (en Chromium sí se veía). Arreglo v0.3.31:
  `z-index` explícito en `.cara-frente` (1→2 al girar) y `.cara-atras` (2→1).
  Las animaciones 3D del juego hay que probarlas en WebKitGTK, no solo en el
  navegador.
- **`window.print()` en Android es un no-op** (wry: `fn print(&self) -> Result<()> { Ok(()) }`) →
  «Imprimir ahora» no daba error y no imprimía (issue #3). En **escritorio sí imprime**: Tauri
  reescribe `window.print()` con `plugin:webview|print` (nativo). No se arregla con `<a download>`:
  en el WebView **tampoco descarga blobs** → usar `plugin:dialog|save` + `plugin:fs|write_file`.
- **Plugin de Android en la propia app (no en un crate)**: hacen falta TRES piezas o el comando falla en runtime (no al compilar): (1) declararlo en `build.rs` con `tauri_build::Attributes::new().plugin("imprimir", InlinedPlugin::new().commands(&["pdf"]))` — sin eso el ACL rechaza `plugin:imprimir|pdf`; (2) registrarlo en `lib.rs` con `register_android_plugin("<package>", "<Clase>")`; (3) su permiso en capabilities. Y como el release usa **R8** (`optimization.enable = true`), la clase necesita regla `-keep` en `gen/android/app/*.pro` o R8 la borra por reflexión (el fallo solo saldría en el teléfono).
- **`js/data/fonemas.js` hace `window.FONEMAS = …` y en un worker no hay `window`**: `js/voz-worker.js` crea `self.window = self` y luego usa `import()` **dinámico** (los `import` estáticos se evalúan ANTES que cualquier línea y reventarían). Lo mismo aplica a cualquier script clásico metido en un worker.
- **onnxruntime-web: NO usar `ort.min.js`** — carga la variante `jsep` (**28 MB**, es para WebGPU). La build **solo WASM en ESM** (`ort.wasm.min.mjs` + `ort-wasm-simd-threaded.{mjs,wasm}`) pesa **14 MB** y es la que usa la app. Además `js/vendor/onnxruntime/` **NO va en los paquetes** (lo quita `preparar-dist`: en la app el ONNX va en Rust); la web sí lo necesita porque Pages sirve la raíz.
- **`const invoker = window.__TAURI_INTERNALS__.invoke` se captura al construir la pantalla**: en
  una prueba, instala el mock de `invoke` **antes** de abrir la pantalla (si no, se queda el viejo).
- **La cabecera `[target."cfg(…)".dependencies]` de `Cargo.toml` se traga TODO lo que
  venga detrás**: al añadir el updater metí `tauri-plugin-fs`, `tauri`, `serde` y `ort`
  dentro de la sección solo-escritorio → en Android el paquete ya no dependía de `tauri`,
  faltaba `DEP_TAURI_DEV` y `tauri_build::build()` palmaba con *«missing `cargo:dev`
  instruction»* (la build de Android de la 0.3.5). Las cabeceras de `target` van **AL
  FINAL** de las dependencias. Verificar con
  `cargo metadata --filter-platform aarch64-linux-android` (ojo: **sin `--no-deps`**, que
  no filtra por plataforma y dice que todo está metido).
- **La marca de salto de CI en el mensaje de commit salta TODOS los workflows**
  (GitHub la detecta en cualquier parte del mensaje, aunque sea para *hablar*
  de ella: me comió una build entera el20/12 porque mi mensaje la mencionaba).
  Los docs ya se saltan solos con `paths-ignore`; si hay que saltárselo a
  propósito, pon la marca al FINAL del mensaje y comprueba `gh run list` justo
  después. Si se olvida: `gh workflow run build.yml` lo dispara a mano.
- **`##[error]Resource not accessible by integration → create-a-release`**: el
  paso «Compilar e empaquetar» compila bien pero **no puede crear el release**.
  NO es el código ni el workflow: es el ajuste **Actions → Workflow
  permissions** del repo (estaba en `read`). Comprobado el24/12/2026: mi token
  sí creaba releases (prueba y borrado), el bloque `permissions: contents:
  write` del workflow estaba presente y la build anterior había funcionado con
  lo mismo → el cambio era externo. Arreglo:
  `gh api -X PUT repos/OWNER/REPO/actions/permissions/workflow -F
  default_workflow_permissions=write` (requiere admin).
  Diagnóstico rápido: relanzar SOLO un job como sonda
  (`gh run rerun <id> --job <id>`) en vez del run entero.
  **El workflow `.github/workflows/diagnostico.yml`** (solo
  `workflow_dispatch`) imprime en segundos qué puede el token de la CI:
  permisos sobre el repo, ajuste de workflow permissions y una prueba real
  de crear/borrar un release. Lanzarlo con `gh workflow run diagnostico.yml`.
  OJO: tiene que pedir **`contents: write`** (con `read` la prueba solo
  demuestra que no puede escribir), y una **re-ejecución hereda el token de
  la run original** — si el token arrancó mal, `gh run rerun` no lo arregla:
  hace falta un run NUEVO (`gh workflow run build.yml`).
- **macOS `cancelled` con `pasos=0` = no hubo runner** (GitHub no le asignó
  ninguno: el trabajo espera y lo cancelan; NO es el código — el mismo commit
  en Windows y Linux sale verde). Relanzar SOLO ese trabajo:
  `gh run rerun <run-id> --job <id-del-job>` (el id cambia en cada intento;
  sacarlo con `gh run view <run-id> --json jobs`). Ha pasado2 veces seguidas:
  si insiste, esperar unos minutos antes de reintentar.
- **Un patrón tipo `algo/*.ext` dentro de un comentario CIERRA el comentario**:
  «*/» está en `js/data/*.js`, en `window.*` y en `js/… .js` — le ha pasado a
  JS y a Rust (tres veces: `datos-json.mjs`, `logica/src/lib.rs` y
  `preparar-dist.rs`, donde el error es `unterminated block comment`). Escribe
  `js/… .js` o pon el `*` en otra parte.
- **`sort` sin `LC_ALL=C` cambia de orden entre máquinas**: «datos.rs» vs
  «datos/datos.json» se ordenan distinto según la colación del sistema → el
  mismo contenido daba un sha256 DISTINTO en la CI (costó4 builds). Cualquier
  hash/firma que se compare entre máquinas lleva `LC_ALL=C sort`.
- **`durations` del modelo MIENTE en la pausa inicial** (medido: «azul» dice475 ms
  de silencio y la «a» empieza a338 ms) → recortar por `(dur[0]−1)·spf` se comía la
  **primera letra** (el94 % de138 palabras salía recortado). El recorte mide ahora la
  **energía** (`limite_habla`) y deja30 ms de respiro; el nivel lo pone `normalizar()`
  (−15,5 dB, referencia histórica de los MP3 de Piper que ya no se usan).
  **`js/voz-worker.js` es el espejo EXACTO** de
  `src-tauri/src/voz.rs`: mismas constantes (`VENTANA`, `UMBRAL`, `MARGEN`, `NIVEL_DB`,
  `RODILLA`, `TECHO`); si cambia una, cambian las dos — **y haz `node --check`**.
  ⚠ El worker se cachea en el navegador: para probarlo en local, carga la URL con
  sello (`js/voz-worker.js?u=…`), o parecerá que el cambio no se aplicó.
- **El recorte de la voz se mide, no se intuye**: `UMBRAL` de `voz.rs` (y su
  espejo `voz-worker.js`) decide dónde empieza el habla. Con el5 % se perdía el
  arranque en **143 de473 palabras** (hasta170 ms) y los peores eran las «f»
  (fricativas, arrancan despacio): «perro» perdía55 ms de la explosión de la
  «p» y se oía «fero». Vigila con **`tools/auditar-recorte.py`** (sintetiza el
  vocabulario y compara umbrales).
  **OJO: la propia auditoría puede mentir si es circular.** El patrón «habla
  audible» (`inicio_real`) tiene que ser MÁS SENSIBLE que el umbral que se
  evalúa; si usas el mismo, el resumen dice «0 pérdidas» por construcción.
  Patrón actual **0,007 %** (`0.00007`; el ruido máximo del silencio inicial
  medido es 0,0039 % del pico → sigue por encima del ruido y es más sensible
  que el umbral vigente 0,01 %):
    ·0,5 % dañaba **20/473** (hasta57,5 ms; **«su»47,5 ms**) — el autor
      reportó que «su» y «tú» sonaban igual y **era cierto**: a «su» se le
      comía la /s/ y quedaba como «tú».
    ·0,1 % todavía dañaba **94/473** (hasta90 ms; «él», «abajo», «ayuda»:
      las vocales arrancan muy tranquilo).
    ·0,05 % (`0,0005`, hasta v0.3.25) aún **cortaba el ataque suave de las
      letras sueltas** del Abecedario («pe», «te», «equis»…): el modelo arranca
      con 80–180 ms de aire/ataque a 0,02–0,1 % del pico; se reportó «se corta
      mucho en las letras simples y no se entiende». En v0.3.26 `UMBRAL` bajó a
      **0,0001** (0,01 %): conserva ese arranque y sigue 2,56× por encima del
      ruido.
  Si cambias `UMBRAL`: pasa la auditoría **y** actualiza `ACTUAL` y el patrón
  de `tools/auditar-recorte.py`, o el resumen mentirá.
- **Las letras del Abecedario tienen que estar en `tools/fonemas.py`**: sus
  nombres (`NOMBRES_ABECEDARIO`: «be», «efe», «hache», «eñe»…) no salen de los
  niveles/catálogo (solo 8 coincidían por casualidad con palabras) → sin esa
  lista, al regenerar `fonemas.js` las demás quedan sin voz y el móvil dice
  «Esta palabra aún no tiene voz incluida». Si cambia un nombre de letra,
  actualiza `NOMBRES_ABECEDARIO` y regenera con
  `uv run --with kittenml python tools/fonemas.py`.
- **Letras y palabras de UNA sílaba: frase portadora + recorte** (v0.3.27):
  KittenTTS2 alucina una consonante inicial al sintetizar utterances de una
  sílaba aislados («a» → «ma», «ka» → «ja», «pe» → «fe»…) y la G salía «que»;
  dentro de «la letra... X» / «dime... X» (el mismo modelo) suenan bien.
  `tools/fonemas.py` guarda para esos textos los tokens de la frase portadora y
  escribe `window.PORTADORES` (169 textos: las 15 letras de `LETRAS_PORTADOR` +
  154 palabras de una sílaba según `es_portador()`/`silabas()`, que excluye
  siglas, signos y letras de dos sílabas; `SIN_PORTADOR` saca «dar» y «diez»,
  que suenan mejor aisladas). `PALABRAS_AJUSTE` corrige los fonemas validados
  de oído: «cruz» → r múltiple doble [k, r, r, ˈ, u, s] (se perdía la /ɾ/ y
  sonaba «cuz»), «tres» → vibrante múltiple [t, r, ˈ, e, s] (salía «te-res»),
  «no» → sin acento [n, o] (sonaba «eno»). La app recorta con
  `voz.rs::recorte_portador` y la web con `voz-worker.js::recortePortador`
  (espejo EXACTO): último bloque de habla tras la pausa con umbral **1 %** del
  pico (con 4 % se comía la fricativa /x/ de «ge» → «que»), hueco **45 ms**
  (18 ventanas de 2,5 ms), margen 30 ms y fades 4 ms. **La coma no basta** para
  palabras: «dime, X» deja una pausa débil y el corte incluía «dime»; las
  palabras usan **puntos suspensivos** («dime... X»), que separan en todas.
  `audio.js` pasa `recortar: true` a `sintetizar`/worker si el texto está en
  `window.PORTADORES`. No editar `fonemas.js` a mano; regenerar con
  `uv run --with kittenml python tools/fonemas.py`. Las constantes del portador
  se cambian a la vez en `voz.rs` y `voz-worker.js`. `window.PORTADORES` va
  como array después de `window.FONEMAS` para no romper a los parsers que leen
  los fonemas hasta la última llave.
  **v0.3.28**: las letras usan también **puntos suspensivos** («la letra... X»):
  con coma la pausa de «ce» medía solo 30 ms (el preludio de la /s/ se la
  comía) y el corte se remontaba hasta «tra» → sonaba «tra ce»; con «...» la
  pausa es de ~240 ms y la letra queda aislada a TODAS las velocidades (a
  1,1–1,2× también fallaban ge y be con coma). Tests Rust para «ge» y «ce».
- **`navigator.vibrate()` NO funciona en el WebView de Android** (se queda
  silencioso aunque esté `VIBRATE` en el manifiesto y haya gesto): para la
  vibración de Atención/Pizarra/Puzzle/acierto la app llama a `UI.vibrar(ms)`
  → `plugin:vibrar|tick` con `{duracion, amplitud}` (Kotlin `VibrarPlugin.kt` +
  `InlinedPlugin` en `build.rs` + `Builder::new("vibrar")` en `lib.rs` +
  `vibrar:default` + `-keep` en `.pro`); en la web normal se usa
  `navigator.vibrate` de respaldo. El nivel sale de Ajustes → «Vibración al
  tocar» (`localStorage`: `pictoamigos.vibracion`: off/suave/normal/fuerte) y
  el botón «Probar vibración» muestra el resultado/error real del plugin. La
  detección nativa usa el userAgent Android (no `Voz.movil`). **En Android 13+
  se pasa `VibrationAttributes` con `USAGE_ACCESSIBILITY`** (y con ahorro de
  batería `USAGE_HARDWARE_FEEDBACK`): AOSP deja `USAGE_TOUCH` en intensidad OFF
  si `HAPTIC_FEEDBACK_ENABLED=0` e ignora todo uso salvo ACCESSIBILITY si
  `VIBRATE_ON=0`; la intensidad de accesibilidad no la apaga ningún ajuste de
  háptica. Antes de eso, el APK podía responder «enviada» y el motor no moverse
  en un Xiaomi con la vibración táctil apagada. El comando `estado` devuelve
  SDK/háptica/vibración/ahorro/silencio para el mensaje de «Probar vibración».
  Si aun así no vibra: pedir el texto completo del botón (ahora incluye
  «Android NN» y avisos del sistema) y comprobar hardware con otra app.
- **La fila de 4 segmentos de Vibración desbordaba Ajustes a 360 px**: un
  `.ficha-ajustes` (CSS grid) agrandaba su pista al «min-content» de la fila y
  la tarjeta entera se salía (scrollWidth365 en vista345; los botones quedaban
  cortados por la derecha). Arreglo: `grid-template-columns: minmax(0,1fr)` +
  `min-width:0` en los hijos y `.fila-vibracion` con 4 columnas iguales y
  fuente 13 px. Medir Ajustes siempre a 360 y 390.
- **Cada plugin de Android necesita SU `Builder::new("<nombre>")` en `lib.rs`**.
  `api.register_android_plugin(pkg, clase)` carga la clase de Kotlin bajo
  **`self.name`** —el nombre del plugin RUSTO donde se invoca— (tauri
  `src/plugin/mobile.rs`: `let plugin_name = self.name;`). Si registras dos
  clases dentro del MISMO `setup`, **la segunda pisa a la primera**. Le pasó a
  la 0.3.13: `PantallaPlugin` se registró dentro del setup de `imprimir` y
  entonces (1) `plugin:imprimir|pdf` dejó de encontrar el comando → «se perdió
  la impresión nativa» y (2) `plugin:pantalla|completa` no existía → «el notch
  no se aplicó». **DOS síntomas, UN fallo** (los reportó el autor en días
  distintos). Arreglo: un `.plugin(Builder::new("pantalla")…)` aparte, a
  alinear con el `InlinedPlugin` de `build.rs` y con `pantalla:default` en
  capabilities (esos dos ya estaban bien; solo estaba mal el `lib.rs`).
  Diagnóstico que lo delató: leer la fuente de Tauri en
  `~/.cargo/registry/src/*/tauri-*/src/plugin/mobile.rs` y ver que el nombre
  sale de `self.name`, no de la clase. **No se puede probar en local** (hace
  falta el teléfono): el síntoma solo sale en el APK.
- **`values-night/themes.xml` NO fusiona el tema: lo SUSTITUYE**. Los
  qualifiers de Android (`-night`, `-land`, `-v21`…) **no heredan** los `<item>`
  de la variante base: si `values-night/themes.xml` define el mismo `<style>`,
  Android usa **solo ese** y lo que esté en `values/themes.xml` desaparece.
  Le pasó a la 0.3.13: el night de plantilla de Tauri (con `<!-- Customize your
  theme here -->` y **cero** items) sobrescribía el `windowFullscreen` y, con
  el móvil en **tema oscuro**, la barra de estado no se ocultaba («el notch no
  se implementó, sigue igual»). Arreglo: **borrar** el `values-night/` si no
  aporta nada (lo que quedó en la0.3.14) y, si algún día hace falta, repetir
  TODOS los items. Detección: `diff values/themes.xml values-night/themes.xml`.
  Segunda red de seguridad: `PantallaPlugin.completa()` **oculta la barra por
  código** (`insetsController.hide(statusBars())`), así el resultado no depende
  de que el tema acierte.
- **`.fila-ajuste` va en COLUMNA** (etiqueta sobre el control): en Ajustes
  está bien, pero metida en una **barra horizontal** estira la fila a85 px
  (medido en844×390) y la pantalla se desborda ~30 px en apaisado. En las barras
  de los JUEGOS hay que ponerle `flex-direction: row` (regla
  `.opciones-juego > .fila-ajuste`). Síntoma: `#vista` con `scrollH > clientH`.
- **`margin-inline:auto` en un ítem de flex ANULA el `stretch`**: si un hijo
  de una columna flex (p. ej. `.rejilla-niveles` dentro de `.pantalla-agendas`)
  lleva márgenes automáticos, NO se estira al ancho del padre: toma su
  «max-content» (medido:796 px dentro de un padre de358 → 5 columnas de148 en
  un móvil de390 y nombres cortados). Arreglo: **`width:100%`** explícito en la
  rejilla (con `max-width:900px` + `margin-inline:auto` sigue centrándose).
- **Un cálculo que depende de un selector se hace AL PINTAR, no al crear**:
  en el ejercicio Atención, `pintarTrazo` se construía con un
  `const paso = 80/(lado-1)` FUERA de la función → al cambiar de 3×3 a 4×4 los
  puntos se recolocaban pero las líneas seguían con el paso viejo («en 4×4 no
  cuadran las líneas y los puntos», reportado por el autor). Cualquier valor
  que dependa de una opción del usuario tiene que calcularse dentro de la
  función que lo usa. Detectado en el móvil; en el navegador solo salía si se
  cambiaba de rejilla (mi primera prueba no la cambiaba).
- **Iconos**: `python3 tools/generar-iconos.py <png cuadrado>` genera los de
  Tauri **y** los web (favicon/192/512). Sin argumento dibuja el logo antiguo.
  El oficial ahora es el arcoíris de neurodiversidad.
- **`repeat(2, 1fr)` desborda en el HOME a 360 px**: `1fr` es `minmax(auto,1fr)`
  y el min-content de las tarjetas agrandaba las pistas (medido con el iframe a
  360: columnas de 178,6 + 159,3 + 12 de gap = 350 dentro de una rejilla de
  313 → `#vista.scrollWidth` 368 > 345, barra horizontal). La media query
  `@media (max-width:380px)` de `.rejilla-niveles/.rejilla-pictogramas` usa
  ahora `repeat(2, minmax(0,1fr))` + `.tarjeta-nivel { min-width:0 }`. Mismo
  criterio que `.rejilla-abc` (2 columnas con `minmax(0,1fr)`).
- **`auto-fill` con `minmax(148px, 180px)` cuenta las columnas con el MÁXIMO**:
  en el móvil343 px solo cabía UNA columna (parecía que el CSS no se aplicaba).
  El tope de ancho de las tarjetas va en la **REJILLA** (`max-width: 900px;
  margin-inline: auto`), dejando las celdas en `1fr`. Ver SECCIÓN:
  PROPORCIÓN-DE-TARJETAS; medido con **iframes** (no hay `emulate` en este
  entorno y el navegador acoplado de `browse` está sin conectar).
- **El `.wasm` salía de la CACHÉ tras regenerarlo** (medido: `transferSize:0`
  y32 bytes de diferencia): el binario viejo seguía corriendo y los cambios
  «no se veían». Por eso `js/contenido.js` importa el glue y el `.wasm` **con
  `?v=<versión>`** (y `fonemas.js` igual). No quitar ese sello.
- **Al cambiar `VARIANTES` (comparador) hay que actualizar DOS sitios**: el
  Rust (`logica/src/comparador.rs`) **y** la referencia congelada
  (`tools/referencia/mic-original.js`); después `node tools/paridad.mjs`
  (regenera el oro) + `bash tools/build-wasm.sh` + commitear `js/wasm/`. Si
  solo cambias el Rust, el oro sigue diciendo lo viejo y la paridad miente.
- **Android NO se autoactualiza — a propósito** (decisión del autor,21/12/2026):
  `tauri-plugin-updater` **no soporta móvil** (oficial: Android ✗, iOS ✗), así que
  el botón «Actualizar ahora» abre el **repositorio** para descargar el APK (y la
  web hace lo mismo por la API de releases). Se valoraron y descartaron: apuntar el
  enlace **directo al APK** (~10 líneas de JS) y un **plugin Kotlin** que descarga
  e instala sin salir de la app (permiso `REQUEST_INSTALL_PACKAGES` + FileProvider,
  que ya existe en `file_paths.xml`, + regla `-keep` para R8). Si alguien lo retoma,
  ahí está el mapa; probar SIEMPRE en el móvil del autor.
- **La decisión de la voz ya está en Rust**: `ficheroDe`/`hayLocal` y el
  troceado de `hablarSecuencia` viven en `logica/src/voz.rs` (pruebas en
  `logica/tests/voz.rs`, con datos sintéticos porque `SONIDOS` está vacío
  desde E3). **La Fase E2 (excepciones de voz) está APLAZADA**: el21/12/2026,
  tras el arreglo del postproceso (primera letra +7 dB), el autor probó la
  batería de voces y ya no hace falta — retomar SOLO si sale algo nuevo.
  Si tocas esa lógica en `js/audio.js`, cámbiala ALLÍ y regenera
  el wasm; la reproducción (`<audio>`, speechSynthesis, timers) se queda en JS.
- **El `.wasm` no es byte-idéntico entre máquinas** (medido:28 bytes con el
  mismo rustc y las mismas dependencias) → NO comparar binarios en la CI:
  se compara la HUELLA de las fuentes (`js/wasm/origen.sha256`, que genera
  `tools/build-wasm.sh`) y la paridad la dan los tests de `logica/`.
- **`git commit -m "…"`** se rompe con las comillas del mensaje →
  escribir el mensaje con Python en `/tmp/…` y `git commit -F fichero`.
- **`pkill -f <patrón>`** mata el propio shell si el patrón aparece en la
  línea de comando.
- **Heredocs `<<'EOF'`** a veces fallan al cerrar → preferible Python.
- **`js/data/fonemas.js` NO se regenera desde `sonidos.js`** (E3: ese mapa está
  vacío y la herramienta lo sabe — lee los vocabularios y tiene guardián de
  regresiones). Regenerarlo con la fuente equivocada borraría los fonemas y la
  app quedaría muda.
- **No regeneres `dist/` con la app dev abierta**: `tauri dev` la sirve desde
  ahí y cambiarle los ficheros debajo rompe su carga (la app deja de hablar).
  Cierra la ventana, corre `preparar-dist` y vuelve a lanzarla.
- **Listas huérfanas en `tools/*.txt`**: son COLAS de trabajo, no fuentes de
  verdad. `preparar-dist` filtraba los MP3 con `tools/audios-catalogo.txt`
  (ninguna herramienta la regeneraba): con los +4.247 sinónimos le faltaban
  4.253 palabras y se colaban 4.267 MP3 en los paquetes Básico/Medio
  (+80 MB). Ahora lee `catalogo.js` directo. Si añades palabras a un mapa,
  revisa QUIÉN lo consume antes de darlo por bueno.
- **`idDe()` busca en TODOS los mapas** (PICTOS/PICTOS_MEDIO/CATALOGO): si
  añades un id en `pictos.js` prevalece sobre el catálogo generado.
- **El carrusel de la Pizarra**: `touch-action: none` en las tarjetas (se
  arrastran) → no se puede deslizar con el dedo; se navega con flechas cuyo
  paso es `ancho + hueco` (salto exacto, sin `behavior:"smooth"`: el
  `scroll-snap` interrumpía la animación).
- **Etiquetas largas** en un carrusel `display:flex` estiran TODAS las
  tarjetas (se alinean a la más alta) → limitar a 2 líneas.
- **Los `.html` de `escenas/`** no se empaquetan (`preparar-dist` los
  excluye), pero no deben quedarse en el repo: se generan, se revisan y se
  borran.
- **Modelos grandes** (SDXL 6,9 GB, BiRefNet) **fuera del repo**.

---

## 8. Antes de terminar

```bash
git status --short          # no dejar cambios sueltos
node --check js/*.js        # sintaxis
git add -A && git commit -F /tmp/mensaje.txt && git push
gh run list --limit 1       # y vigilar hasta verde
```

Release notes = **solo diferencias** con la versión anterior + los **detalles
técnicos** de esas diferencias (qué y por qué) + **crédito y agradecimiento
personal solo de quien ayudó en ESA versión** (quien reportó, probó o aportó:
no repetir en cada lanzamiento el agradecimiento a la misma persona; p. ej.
@auroraelizondo760827 solo en los lanzamientos en que ayudó). **Los créditos de
los modelos de IA con los que se ha hecho el programa SÍ van en las notas**
(lista en README/docs). Nada estático largo (lo demás vive en los commits y en
`docs/DOCUMENTACION.md`). Los modelos de IA que ayudaron a crear la app se
documentan solo en git (README/docs), no en la pantalla de Créditos de la app
(la app lista los modelos que usa: Kitten TTS, Vosk, SDXL). OJO: el lenguaje
de los **comentarios en los issues** es distinto — sin tecnicismos: ver
sección9.


## 9. Con quién hablamos y cómo (issues y notas del lanzamiento)

**Quién escribe en los issues**: **docentes, profesionales de la salud y padres
de niños con TEA** — no personal técnico. Por la forma de reportar se identifica
el perfil (un docente cuenta cómo se usa en clase, un profesional de la salud
lo que observa, un padre lo que le pasa en casa a su hijo). **No hace falta
diagnosticarlo**: con el dato que trae basta.

**Comentarios en los issues**: lenguaje **sencillo y cercano, en «usted»**,
frases cortas. **Sin tecnicismos** (nada de nombres de APIs, librerías,
ficheros ni lenguajes de programación). Se cuenta **qué pasaba, qué se hizo y
qué tiene que hacer él ahora**, con pasos numerados cuando haya que probar
algo. Los **números de versión sí van** (para saber qué instalar) y **se
agradece siempre**.

- Lo que **NO**: «la app usa `window.print()` y el WebView no lo implementa».
- Lo que **SÍ**: «en Android el botón no hacía nada; ya está corregido y ahora
  abre la ventana de impresión del teléfono».

**En las notas del lanzamiento y en el README la voz es la REAL**: modelo local
**KittenTTS2** embebido (y voz del dispositivo/opcional en la web), **sin audios
pregrabados**. No copiar frases de versiones antiguas que hablen de MP3, Piper o
voces retiradas; si se menciona la historia, que quede claro que ya NO se usa.

**Lo técnico va en las notas del lanzamiento** (el cuerpo del release): ahí sí
se cuentan los detalles (qué se cambió, por qué y con qué herramientas) y se da
**crédito y agradecimiento a quien contribuyó** (quien reportó, quien probó,
quien aportó código). Los mensajes de commit y `docs/DOCUMENTACION.md` siguen
siendo el registro técnico completo.

**Guía de reporte de fallas**: el issue **#4**
(`https://github.com/MusiCrazyJavier/pictoamigos/issues/4`) está fijado
(pinned) con los datos que hay que contar y un ejemplo real («la C decía
“tra ce”»); la plantilla está en `.github/ISSUE_TEMPLATE/falla.md`. La app
enlaza a la guía en **Ajustes → Acerca de** (botón «¿Algo no funciona?
Reportar una falla») y en **Créditos** (ficha «¿Encontró una falla?»), con
`FALLAS` en `js/screens.js`. Si se crea otra guía o cambia el número de issue,
actualizar README, AGENTS, DOCUMENTACION y `FALLAS`. **Nunca** pedir datos
personales del niño.

**Créditos al día (v0.3.30)**: la pantalla Créditos (`js/screens.js`) tiene
fichas de: ARASAAC con la cita obligatoria + pictos propios (5 IA 990001–990005,
dedos 1–10, ABC 990010), Kitten TTS 2 (Apache-2.0), espeak-ng solo al compilar
(GPL-3.0), Vosk/Kaldi + `vosk-model-small-es-0.3` + Vosk-Browser (Apache-2.0),
SDXL base 1.0 (12 escenas + 5 pictos IA; *La Catrina* de Posada), ONNX Runtime
(MIT), Tauri 2 + plugins (MIT/Apache-2.0), jsPDF (MIT), ARASAAC (pictogramas y catálogo; la app no consulta su API en tiempo de ejecución) y
agradecimientos (@auroraelizondo760827). **Los modelos de IA que ayudaron a
crear la app (MiMo, Qwen3.8 Flash Next, DeepSeek V4.1 Flash, OpenCode) van
SOLO en git (README/DOCUMENTACION), no en la pantalla de Créditos; sus
créditos SÍ se incluyen en las notas de los lanzamientos, pero el
agradecimiento personal a una misma persona solo se repite en los
lanzamientos en que ayudó.** **No** presentar
ffmpeg/LAME ni espeak-ng como voz de respaldo actual (histórico / solo al
compilar). **v0.3.30** (sugerencia de ARASAAC): la cita de ARASAAC también se ve al pie del
Inicio (`CREDITO-ARASAAC`: `js/screens.js` + `css/styles.css`) y el menú de cabecera tiene
un botón directo a Créditos (`#boton-creditos` en `index.html`/`js/main.js`); las hojas
impresas y los PDF ya llevan la cita al pie. **La app NO llama a `api.arasaac.org` en tiempo
de ejecución**: los pictogramas y el catálogo van incluidos; solo si falta una imagen local
se prueba `static.arasaac.org` (CDN de imágenes). La API pública se usó solo en herramientas
de generación (`tools/catalogo-arasaac.py`). **ARASAAC respondió (29/12/2026)**: no incluyen apps
de terceros en su catálogo/Aula Abierta; confirmaron la compatibilidad con CC BY-NC-SA; la
futura autenticación afectará **a la API y también al CDN de imágenes** (avisarán plazos) y
PictoAmigos quedó en su **lista de aplicaciones usuarias**. Aclararon (29/12/2026, segundo
correo) que su recomendación de usar API + caché en vez de empaquetar el catálogo es **solo
una sugerencia técnica, no una exigencia de la licencia**, y que **no tienen inconveniente**
con el almacenamiento local mientras se respete CC BY-NC-SA; avisarán de los cambios de
autenticación (API y CDN) para revisar lo que dependa del CDN. Datos actuales: los 9.851
IDs usados tienen su `300.webp` local (14.085 imágenes en total) y las 11 imágenes `500.webp`
de las frases también están; el CDN `static.arasaac.org` es solo respaldo si faltara una
imagen. Al añadir un componente, modelo o picto propio, actualizar
`creditos()` en `js/screens.js`, el README y `docs/DOCUMENTACION.md`.

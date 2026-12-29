# Difusión de PictoAmigos — estado y textos listos

*Actualizado: 29/12/2026 · versión 0.3.30 (beta).*

Esta guía separa lo que **ya está hecho en el repositorio** de lo que **requiere una acción
externa** (cuentas, formularios, comunidades). El repositorio ya trae preparado todo lo que
se puede preparar sin usar cuentas de terceros.

## 1. Ya hecho (no requiere nada más)

| Elemento | Estado |
|---|---|
| Licencia | **GPL-3.0-or-later** (`LICENSE` incluido en los paquetes) |
| Privacidad | Sin cuentas, anuncios, analytics ni telemetría; ajustes en `localStorage`; la web es PWA estática |
| Código | Público en GitHub (`MusiCrazyJavier/pictoamigos`), con tests y CI para 5 plataformas |
| Instaladores | Windows (exe/msi), Android (APK arm64), Linux (AppImage/deb/rpm), macOS (dmg), tar.gz; 8 assets por release firmados (minisign) |
| Versión web | PWA offline en GitHub Pages: <https://musicrazyjavier.github.io/pictoamigos/> |
| **Botones de descarga** | En `README.md` y `README.en.md` (un clic a la versión actual) y **página de descargas** <https://musicrazyjavier.github.io/pictoamigos/docs/descargar.html>, que consulta la API de GitHub y siempre enlaza la última release publicada |
| README | Español + resumen en **inglés** (`README.en.md`) con selector de idioma |
| Capturas | 18, en vista de móvil (390×844) en `docs/capturas/` |
| Metadatos del repo | Descripción, homepage y 16 *topics* (`aac`, `arasaac`, `assistive-technology`, `autism`, `tauri`, `pwa`, `offline-first`…) |
| **Metadatos Android (Fastlane)** | `fastlane/metadata/android/es-MX/` y `en-US/`: título, descripción corta y larga, icono 512×512, 8 capturas 390×844 y changelog `3029.txt`. Sirven para **F-Droid e IzzyOnDroid** |
| **AUR (Arch Linux)** | `packaging/aur/PKGBUILD` + `.SRCINFO` para `pictoamigos-bin 0.3.30`, con los `sha256` reales del `.deb` y de `LICENSE`; empaqueta el `.deb` oficial sin recompilar |
| **Borradores de PR** | `docs/pr/awesome-accessibility.md` y `docs/pr/awesome-autism-tech.md`, con la línea exacta, el texto del PR y los pasos |
| Atención de usuarios | Guía **fijada (pinned)** para reportar fallas: issue [#4](https://github.com/MusiCrazyJavier/pictoamigos/issues/4) + plantilla `.github/ISSUE_TEMPLATE/falla.md` |
| Guía de difusión | `docs/DIFUSION.md` (este archivo) |

### Por qué no se usan URLs `/releases/latest/download/...`

GitHub solo considera «latest» a las versiones **no pre-release**; como todos los lanzamientos de
PictoAmigos son **beta (`pre-release`)**, `releases/latest` devuelve 404, y además los assets
llevan número de orden y versión (`3-PictoAmigos-0.3.29-Android.apk`). La solución: botones con
las URLs exactas de la versión actual en ambos README (se actualizan al subir versión) más la
**página de descargas** (`docs/descargar.html`), que consulta
`/releases?per_page=10` y enlaza los assets de la primera release publicada.

## 2. Lo que falta (acciones externas, con tu cuenta)

| Canal | Estado | Quién lo hace / qué falta |
|---|---|---|
| **Catálogo de software de ARASAAC** | **Cerrado** (29/12/2026) | Respondieron que no incorporan aplicaciones de terceros a sus catálogos ni a Aula Abierta (solo propias o colaboraciones). Confirmaron la compatibilidad de la licencia CC BY-NC-SA y añadieron a PictoAmigos a su **lista de aplicaciones usuarias**. Avisaron de que la futura autenticación afectará a la **API y al CDN**; contactarán con plazos y cambios técnicos. Aclararon después que su recomendación de API + caché es solo una sugerencia técnica, no una exigencia de la licencia, y que no tienen inconveniente con el almacenamiento local mientras se respete CC BY-NC-SA. Avisarán de los cambios de autenticación (API y CDN) para revisar lo que dependa del CDN; hoy el CDN es solo respaldo (todas las imágenes usadas están locales). |
| **IzzyOnDroid** (Android) | Pendiente | **Tú**, con una cuenta de **Codeberg** (gratuita), abriendo un issue en <https://codeberg.org/IzzyOnDroid/repodata/issues/new/choose> con la plantilla **«App Inclusion Request»** (respuestas listas en §3.2 y en `docs/izzyondroid-solicitud.md`). El botón normal «Nueva incidencia» abre un formulario en blanco; la lista de plantillas está en `/issues/new/choose`. La metadata Fastlane que piden ya está en el repo; ellos escanean el APK firmado de Releases y revisan que no haya rastreadores. |
| **F-Droid** | Pendiente | **Receta de compilación** (lo más laborioso). La metadata Fastlane ya está. F-Droid compila desde fuentes: haría falta una receta en `fdroiddata` con Tauri + Rust + Android NDK, declarar la consulta a `api.github.com` (Ajustes → actualizar) como *NonFreeNet* o quitarla en Android, y revisar las imágenes ARASAAC (CC BY-NC-SA no es licencia libre para software). Recomendación: probar primero **IzzyOnDroid**. |
| **AUR** (Arch Linux) | Pendiente | **Tú**, con una cuenta AUR y una clave SSH, tras probar el paquete en Arch (`makepkg -si` + `namcap`) y subir `packaging/aur/PKGBUILD` y `.SRCINFO` (ver §4). Aquí no hay Arch para probarlo. |
| **Flathub** | Pendiente | **Sin preparar**: requiere manifest Flatpak (runtime GNOME) y revisión. El AppImage, el `.deb`, el `.rpm` y AUR cubren Linux mientras tanto. |
| **Awesome lists** (PRs) | Pendiente | **Tú**, con tu cuenta de GitHub: los borradores están en `docs/pr/` para **awesome-accessibility** (sección *Speech and AAC*) y **awesome-autism-tech** (sección *Open Source*). Ver §5. |
| **Comunidades** (difusión) | Pendiente | **Tú**, desde tus cuentas (texto en §3.4), respetando las normas de cada grupo: Reddit (`r/autism`, `r/Autism_Parenting`, `r/slp`, `r/specialeducation`, `r/Teachers`, `r/tauri`, `r/rust`, `r/linux`, `r/opensource`), Mastodon/Fediverso (#AAC #autismo #TEA #accesibilidad #Tauri #softwarelibre), grupos de Facebook y Telegram de familias, docentes de educación especial y terapeutas de lenguaje en México y Latinoamérica, y foros de la Nueva Escuela Mexicana. |

## 3. Textos listos para copiar

### 3.1. Presentación para ARASAAC (español, sin tecnicismos)

**Cómo enviarla:** entra a <https://arasaac.org/contact-us>, escribe tu nombre y tu correo, pon
el asunto y pega el mensaje. Responde la pregunta antifraude («¿cuántos dedos?») y pulsa *Enviar*.
Te contestan por correo.

> **Asunto:** Solicitud de inclusión de PictoAmigos en su listado de aplicaciones (AAC Apps)
>
> Buenas tardes:
>
> Me llamo Francisco Javier Fuentes Rodríguez. Desarrollé **PictoAmigos**, una aplicación
> gratuita y sin anuncios de comunicación aumentativa y alternativa para niños con TEA.
> Usa los pictogramas de ARASAAC con la cita y la licencia CC BY-NC-SA que ustedes indican
> (autor Sergio Palao), y no tiene fines comerciales.
>
> Funciona sin conexión en Android, Windows, Linux, macOS y también en el navegador
> (https://musicrazyjavier.github.io/pictoamigos/). Tiene niveles de pictogramas con voz en
> español de México, formación de frases, práctica de pronunciación en el dispositivo, juegos,
> abecedario, agendas visuales «Primero – Después» y búsqueda en el catálogo de ARASAAC.
> No recoge datos personales.
>
> Me gustaría pedirles incluirla en su listado de aplicaciones («AAC Apps») para familias y
> escuelas. El código y las descargas están aquí:
> https://github.com/MusiCrazyJavier/pictoamigos
>
> Muchas gracias por su trabajo y por ARASAAC.
> Un saludo cordial,
> Francisco Javier Fuentes Rodríguez

### 3.2. Solicitud para IzzyOnDroid (inglés)

**Cómo enviarla:** crea una cuenta gratuita en <https://codeberg.org> (si no tienes) y confirma
el correo. Entra a <https://codeberg.org/IzzyOnDroid/repodata/issues/new/choose>, elige la
plantilla **App Inclusion Request** y rellena el formulario. Las respuestas completas para cada
campo (resumen, descripción, instrucciones de compilación, uso de IA y avisos) están en
**`docs/izzyondroid-solicitud.md`**; el título es `[AppRequest] PictoAmigos`.

Resumen de los datos principales:

> **App:** PictoAmigos
> **Package ID:** `com.franciscojavier.pictoamigos`
> **Version:** 0.3.30 (beta; released as pre-release, tag `v-app-v0.3.30`)
> **License:** GPL-3.0-or-later (FOSS)
> **Source code:** https://github.com/MusiCrazyJavier/pictoamigos
> **Fastlane metadata:** `fastlane/metadata/android/` (`es-MX` and `en-US`)
> **Release / APK (arm64, universal):**
> https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.30/3-PictoAmigos-0.3.30-Android.apk
> **minSdk 24 / targetSdk 37**, built with Tauri 2 + Rust; WebView-based.
> **No ads, no analytics, no trackers, no accounts, no Google Play Services.** Settings stay in
> `localStorage`. The only network uses are optional: GitHub API to check for a newer version
> (opens the repo to download; no silent self-update on Android) and the public ARASAAC image
> CDN (static.arasaac.org) as a fallback when a bundled pictogram is missing (the app does not
> call the ARASAAC API at runtime). Speech recognition (Vosk) and TTS (KittenTTS2 ONNX)
> run on-device. The interface and voice are in Spanish (Mexico).
> **Screenshots:** https://github.com/MusiCrazyJavier/pictoamigos/tree/main/docs/capturas
> **Issue tracker:** https://github.com/MusiCrazyJavier/pictoamigos/issues
>
> I am the developer of the app. Please consider adding PictoAmigos to IzzyOnDroid. Thank you!

### 3.3. Entradas para *awesome lists* (inglés)

Los borradores completos (línea exacta, título, cuerpo del PR y pasos) están en:

- **`docs/pr/awesome-accessibility.md`** — `lukeslp/awesome-accessibility`, sección
  *Assistive technology → Speech and AAC*.
- **`docs/pr/awesome-autism-tech.md`** — `hbcondo/awesome-autism-tech`, sección *Open Source*.

Listas descartadas (para no perder tiempo): **awesome-tauri** ya no tiene sección de
aplicaciones (solo guías, plantillas, plugins e integraciones), **awesome-autism**
(`aspergirl-git`) no se actualiza desde 2022 y **awesome-selfhosted** es para servicios
autoalojables, no para una app de escritorio/PWA.

### 3.4. Publicación para familias y docentes (español)

> **PictoAmigos: app gratis de pictogramas con voz para niños con TEA**
>
> Les comparto PictoAmigos, una app gratuita y sin anuncios de pictogramas (ARASAAC) pensada
> para niños con autismo. Se puede probar al instante en el navegador, sin instalar:
> https://musicrazyjavier.github.io/pictoamigos/
>
> Incluye voz en español de México que funciona sin internet, niveles de vocabulario, formación
> de frases, práctica de pronunciación, juegos, abecedario, agendas «Primero – Después»,
> impresión de pictogramas y el catálogo de ARASAAC. No pide registro ni datos personales.
> También hay app para Android, Windows, Linux y macOS en:
> https://github.com/MusiCrazyJavier/pictoamigos/releases
>
> Es un proyecto en beta: si algo falla, se agradece el aviso desde la guía de reportes
> https://github.com/MusiCrazyJavier/pictoamigos/issues/4

## 4. AUR: paquete listo, solo falta probarlo en Arch y subirlo

Los archivos están en **`packaging/aur/`**:

- `PKGBUILD` — `pictoamigos-bin 0.3.30-1`, `x86_64`, `pkgdesc` en inglés (68 caracteres, regla
  del AUR), licencias `GPL-3.0-or-later` y `CC-BY-NC-SA-4.0` (código + pictogramas ARASAAC),
  depende de `gtk3`, `webkit2gtk-4.1`, `gst-plugins-base` y `gst-plugins-good` (audio de
  WebKitGTK), descarga el `.deb` oficial del release y lo desempaqueta con `bsdtar` usando el
  comodín `data.tar.*` (no recompila); instala `LICENSE` en `/usr/share/licenses/pictoamigos-bin/`
  y aplica `chmod -R go-w "$pkgdir"`.
- `.SRCINFO` — generado a mano con los mismos datos; en Arch conviene regenerarlo con
  `makepkg --printsrcinfo > .SRCINFO`.

Los `sha256` ya están comprobados contra los archivos reales de la 0.3.30:

- `5-PictoAmigos-0.3.30-Linux.deb` → `9962c7a713ba397f2ae24b32afa349156c9cf976328e28002bb8c3b6e17c8325`
- `LICENSE` (tag `v-app-v0.3.30`) → `3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986`

**Probado en Arch (29/12/2026):** `makepkg -f` verificó los dos `sha256`, desempaquetó el `.deb`
y generó `pictoamigos-bin-0.3.30-1-x86_64.pkg.tar.zst` (170 MB; incluye `usr/bin/pictoamigos`,
el `.desktop` y `LICENSE` en `/usr/share/licenses/`). Falta `namcap` y subirlo con tu cuenta.

**Pasos en Arch (con tu cuenta):**

*(`namcap` no está instalado en este equipo; conviene pasar `namcap PKGBUILD` y
`namcap pictoamigos-bin-*.pkg.tar.zst` antes de subir.)*

```bash
cd packaging/aur
makepkg --printsrcinfo > .SRCINFO   # comprobar que coincide
makepkg -si                          # construye e instala desde el .deb oficial
namcap PKGBUILD pictoamigos-bin-*.pkg.tar.zst   # revisar avisos
```

Si todo va bien, subirlo a AUR (hace falta cuenta en <https://aur.archlinux.org> y la clave SSH
pública cargada en tu perfil):

```bash
git clone ssh://aur@aur.archlinux.org/pictoamigos-bin.git
cp PKGBUILD .SRCINFO pictoamigos-bin/
cd pictoamigos-bin
git add PKGBUILD .SRCINFO
git commit -m "Initial upload: pictoamigos-bin 0.3.30"
git push
```

## 5. Cómo enviar los PR de las *awesome lists*

1. Abre el borrador que corresponda: `docs/pr/awesome-accessibility.md` o
   `docs/pr/awesome-autism-tech.md`.
2. Entra al repositorio en GitHub y pulsa **Fork** (necesitas tu cuenta de GitHub).
3. En tu fork, abre el README, pulsa el lápiz (**Edit**) y añade la línea en el lugar indicado
   (en *awesome-accessibility* va en orden alfabético; en *awesome-autism-tech* al final de la
   sección *Open Source*).
4. *Commit changes* con un mensaje como `Add PictoAmigos to Speech and AAC`.
5. Pulsa **Compare & pull request**, copia el título y la descripción del borrador y pulsa
   **Create pull request**.
6. En *awesome-accessibility* se ejecutan dos comprobaciones automáticas (enlaces y formato);
   si alguna se queja, se corrige en el mismo PR.

## 6. Checklist para futuras versiones

1. Subir la versión en los 4 sitios (`tauri.conf.json` + `index.html?v=`, `Cargo.toml`,
   `version.js`) y publicar el release **quitando el borrador** (`gh release edit --draft=false`).
2. **Actualizar los botones de descarga** de `README.md` y `README.en.md` a la nueva versión
   (las URLs llevan `v-app-vX.Y.Z/…-X.Y.Z-…`). La página `docs/descargar.html` no se toca: coge
   sola la última release publicada.
3. Mantener al día `README.en.md` (resumen) y `docs/capturas/` si cambia alguna pantalla.
4. **Fastlane**: añadir `fastlane/metadata/android/es-MX/changelogs/<versionCode>.txt` y
   `en-US/…` con el número de versión de Android (`versionCode`, p. ej. `3030.txt`).
5. **AUR** (si ya está publicado): actualizar `pkgver` y los dos `sha256` en
   `packaging/aur/PKGBUILD`, regenerar `.SRCINFO` y subir el cambio.
6. Comprobar que las 6 URLs de `latest.json`, las 8 de assets, la firma minisign y Pages siguen
   respondiendo.

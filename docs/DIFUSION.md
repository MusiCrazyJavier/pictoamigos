# Difusión de PictoAmigos — estado y textos listos

*Actualizado: 29/12/2026 · versión 0.3.29 (beta).*

Esta guía separa lo que **ya está hecho en el repositorio** de lo que **requiere una acción
externa** (cuentas, formularios, comunidades). Toda la parte técnica del proyecto ya cumple los
requisitos habituales de las tiendas y listas de software libre.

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
| Atención de usuarios | Guía **fijada (pinned)** para reportar fallas: issue [#4](https://github.com/MusiCrazyJavier/pictoamigos/issues/4) + plantilla `.github/ISSUE_TEMPLATE/falla.md` |
| Topics/difusión | `docs/DIFUSION.md` (este archivo) |

### Por qué no se usan URLs `/releases/latest/download/...`

GitHub solo considera «latest» a las versiones **no pre-release**; como todos los lanzamientos de
PictoAmigos son **beta (`pre-release`)**, `releases/latest` devuelve 404, y además los assets
llevan número de orden y versión (`3-PictoAmigos-0.3.29-Android.apk`). La solución: botones con
las URLs exactas de la versión actual en ambos README (se actualizan al subir versión) más la
**página de descargas** (`docs/descargar.html`), que consulta
`/releases?per_page=10` y enlaza los assets de la primera release publicada.

## 2. Lo que falta (acciones externas)

| Canal | Estado | Qué falta / requisitos |
|---|---|---|
| **Catálogo de software de ARASAAC** | Pendiente | Enviar el texto de la sección 3 por el formulario de contacto de <https://arasaac.org> pidiendo incluir PictoAmigos en su listado de software. Ya cumple: gratuito, no comercial, usa pictogramas con la cita obligatoria. |
| **IzzyOnDroid** (Android) | Pendiente | Solicitar inclusión en <https://izzyondroid.org> (repositorio de solicitudes de IzzySoft). Cumple: GPL-3.0, sin rastreadores ni analytics, APK firmado por el autor en Releases, código y releases públicos. Ver datos en la sección 3. |
| **F-Droid** | Pendiente | Requisitos: metadatos *Fastlane* en `fastlane/metadata/android/es-419/` (título, descripciones, capturas, icono), build desde fuentes (Tauri + Rust), y declarar la conexión a `api.github.com` (comprobación de versión en Ajustes) como *NonFreeNet* o retirarla en Android. Alternativa más rápida: **IzzyOnDroid**. |
| **AUR** (Arch Linux) | Pendiente | Crear `PKGBUILD` de `pictoamigos-bin` (empaqueta el `.deb` o el `.tar.gz` del release), probarlo en Arch y subirlo con cuenta AUR. Ver esbozo en la sección 4. |
| **Flathub** | Pendiente | Requiere manifest Flatpak (runtime GNOME) y revisión; más laborioso. El AppImage, el `.deb`, `.rpm` y AUR lo cubren mientras tanto. |
| **Awesome lists** (PRs) | Pendiente | Entradas sugeridas en la sección 3. Listas: *awesome-tauri*, *awesome-accessibility*, *awesome-aac* / *awesome-autism*, *awesome-selfhosted* (la PWA es auto-alojable). Respetar `CONTRIBUTING` de cada lista, orden alfabético y una línea por app. |
| **Comunidades** (difusión) | Pendiente | Publicar el texto de la sección 3 en grupos y foros (respetando sus normas): Reddit (`r/autism`, `r/Autism_Parenting`, `r/slp`, `r/specialeducation`, `r/Teachers`, `r/tauri`, `r/rust`, `r/linux`, `r/opensource`), Mastodon/Fediverso (#AAC #autismo #TEA #accesibilidad #Tauri #softwarelibre), grupos de Facebook y Telegram de familias, docentes de educación especial y terapeutas de lenguaje en México y Latinoamérica, y foros de la Nueva Escuela Mexicana (incluye sus Campos Formativos y vocabulario local). |

## 3. Textos listos para copiar

### 3.1. Presentación para ARASAAC (español, sin tecnicismos)

> **Asunto:** Solicitud de inclusión de PictoAmigos en su listado de software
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
> Me gustaría pedirles incluirla en su listado de software gratuito para familias y escuelas.
> El código y las descargas están aquí:
> https://github.com/MusiCrazyJavier/pictoamigos
>
> Muchas gracias por su trabajo y por ARASAAC.
> Un saludo cordial,
> Francisco Javier Fuentes Rodríguez

### 3.2. Solicitud para IzzyOnDroid (inglés breve)

> **App:** PictoAmigos
> **Package ID:** `com.franciscojavier.pictoamigos`
> **Version:** 0.3.29 (beta, published as pre-release)
> **License:** GPL-3.0-or-later (FOSS)
> **Source code:** https://github.com/MusiCrazyJavier/pictoamigos
> **Release / APK (arm64, universal):**
> https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.29/3-PictoAmigos-0.3.29-Android.apk
> **minSdk 24 / targetSdk 37**, built with Tauri 2 + Rust; WebView-based.
> **No ads, no analytics, no trackers, no accounts, no Google Play Services.** Settings stay in
> `localStorage`. The only network uses are optional: GitHub API to check for a newer version
> (opens the repo to download; no silent self-update on Android) and the public ARASAAC API to
> fetch pictograms not bundled in the app. Speech recognition (Vosk) and TTS (KittenTTS2 ONNX)
> run on-device.
> **Screenshots:** https://github.com/MusiCrazyJavier/pictoamigos/tree/main/docs/capturas
> **Issue tracker:** https://github.com/MusiCrazyJavier/pictoamigos/issues
>
> Please consider adding PictoAmigos to IzzyOnDroid. Thank you!

### 3.3. Entradas para *awesome lists* (inglés)

- **awesome-tauri** (Apps section):
  `[PictoAmigos](https://github.com/MusiCrazyJavier/pictoamigos) — Free, ad-free AAC app for autistic children with offline KittenTTS2 voice, Vosk speech practice and ARASAAC pictograms (Spanish; Windows, Android, Linux, macOS, PWA).`
- **awesome-accessibility** / **awesome-aac** / **awesome-autism**:
  `[PictoAmigos](https://github.com/MusiCrazyJavier/pictoamigos) — AAC pictogram app with on-device voice in Spanish (Mexico) for autistic children; 1.000+ pictograms, sentence building, offline pronunciation practice, visual schedules; GPL-3.0, no tracking; Android/Windows/Linux/macOS/PWA.`
- **awesome-selfhosted** (si acepta PWA estáticas; revisar sus criterios):
  `[PictoAmigos](https://github.com/MusiCrazyJavier/pictoamigos) — Free AAC app with pictograms and offline on-device voice (Spanish); installable PWA (static hosting) and desktop/Android builds. ([Demo](https://musicrazyjavier.github.io/pictoamigos/), [Source Code](https://github.com/MusiCrazyJavier/pictoamigos)) \`GPL-3.0-or-later\` \`Rust\` \`Docker?\`/static`
  *(Para awesome-selfhosted confirmar antes que la PWA estática encaja en sus criterios; si no, omitir esa lista.)*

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

## 4. Esbozo de PKGBUILD (AUR)

> Solo como punto de partida; comprobar dependencias reales con `dpkg-deb -I
> 5-PictoAmigos-0.3.29-Linux.deb` y probar en Arch antes de subirlo (`namcap`).

```bash
# Maintainer: Francisco Javier Fuentes Rodriguez <...>
pkgname=pictoamigos-bin
pkgver=0.3.29
pkgrel=1
pkgdesc="AAC pictogramas con voz offline para niños con TEA (Tauri)"
arch=('x86_64')
url="https://github.com/MusiCrazyJavier/pictoamigos"
license=('GPL-3.0-or-later')
depends=('gtk3' 'webkit2gtk-4.1' 'alsa-lib' 'libayatana-appindicator')   # confirmar con dpkg-deb -I
provides=('pictoamigos')
conflicts=('pictoamigos')
source=("${url}/releases/download/v-app-v${pkgver}/5-PictoAmigos-${pkgver}-Linux.deb")
sha256sums=('REEMPLAZAR_CON_sha256sum')
package() {
  bsdtar -xf "$srcdir/5-PictoAmigos-${pkgver}-Linux.deb" -C "$srcdir"
  # extraer data.tar.* y copiar usr/ a $pkgdir (ver helpers de Arch: bsdtar -xf data.tar.*)
  ...
}
```

## 5. Checklist para futuras versiones

1. Subir la versión en los 4 sitios (`tauri.conf.json` + `index.html?v=`, `Cargo.toml`,
   `version.js`) y publicar el release **quitando el borrador** (`gh release edit --draft=false`).
2. **Actualizar los botones de descarga** de `README.md` y `README.en.md` a la nueva versión
   (las URLs llevan `v-app-vX.Y.Z/…-X.Y.Z-…`). La página `docs/descargar.html` no se toca: coge
   sola la última release publicada.
3. Mantener al día `README.en.md` (resumen) y `docs/capturas/` si cambia alguna pantalla.
4. Comprobar que las 6 URLs de `latest.json`, las 8 de assets, la firma minisign y Pagés siguen
   respondiendo.

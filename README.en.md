> ## 🧪 **BETA** — under active development
>
> **Versioning:** while in beta, versions are **0.x**; **1.0.0** will be the first mature, stable release.
> Things may change between beta versions; if something breaks, report it and it will be fixed.

# 🧩 PictoAmigos — AAC pictograms with voice for autistic children

🌍 **Language:** [Español](README.md) · English — *the app itself is only in Spanish (Mexico); this English README is a summary for international contributors and reviewers.*

PictoAmigos is a **free, ad-free augmentative and alternative communication (AAC)** app for
autistic children, built in **Spanish (Mexico, es-419)**. Children tap pictogram cards that
**speak out loud**, build 3–4 word sentences, practise pronunciation with the microphone, play
learning games, browse an alphabet board and follow visual schedules. It works on **phones,
tablets and desktops**, with single-button navigation and **offline** support.

**No accounts, no ads, no tracking, no telemetry.** Everything (settings, schedules, progress)
stays in the device's local storage; the app does not collect or send personal data.

## ⬇️ Download (beta 0.3.30)

<p align="center">
  <a href="https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.30/3-PictoAmigos-0.3.30-Android.apk"><img src="https://img.shields.io/badge/Android-APK%20(arm64)-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download Android APK"></a>
  <a href="https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.30/1-PictoAmigos-0.3.30-Windows.exe"><img src="https://img.shields.io/badge/Windows-Installer-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download Windows installer"></a>
  <a href="https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.30/4-PictoAmigos-0.3.30-Linux.AppImage"><img src="https://img.shields.io/badge/Linux-AppImage%20%2F%20deb%20%2F%20rpm-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux"></a>
  <a href="https://github.com/MusiCrazyJavier/pictoamigos/releases/download/v-app-v0.3.30/7-PictoAmigos-0.3.30-macOS.dmg"><img src="https://img.shields.io/badge/macOS-DMG-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS"></a>
</p>

- **One-click downloads** for this version above (Android APK arm64, Windows `.exe`, Linux `.AppImage`,
  macOS `.dmg`). The **[download page](https://musicrazyjavier.github.io/pictoamigos/docs/descargar.html)**
  always serves the latest published release (including `.deb`, `.rpm`, Windows `.msi`), and
  **[all releases](https://github.com/MusiCrazyJavier/pictoamigos/releases)** are on GitHub.
- **Try it now in the browser (PWA, no install):**
  **https://musicrazyjavier.github.io/pictoamigos/**
- Requirements: **Android 7.0+ (arm64)** for the APK; Windows 10/11, macOS and Linux (x86_64) for
  desktop builds. Installers bundle the full catalogue and the local voice model, so the app
  works **offline**.

## ✨ What it includes

- **Pictogram levels** (Communication, Family, Needs, Colours, Shapes, Numbers, Animals, Food,
  Emotions, Clothing, School, and more) with **on-device speech** for every card.
- **Formar Frases**: build 3–4 word sentences and hear them read aloud.
- **Pronunciation practice**: say a word and the app compares it on-device (offline speech
  recognition with Vosk/Kaldi; no cloud service).
- **Abecedario**: all 27 Spanish letters with their spoken names.
- **Games**: Memory, Puzzle, Find the Letter, Attention paths.
- **Visual schedules** (Primero – Después), printable pictogram sheets (2×3, 3×4, 4×6) and PDF
  export, a pictogram board (Pizarra) with search, and an emotions section.
- **Searchable ARASAAC catalogue** (Advanced content level) and a **PWA** that can be installed
  from the browser and runs offline.

## 📸 Screenshots

All screenshots are in **[docs/capturas](docs/capturas/)** (18, phone view 390×844, advanced
content, all sections enabled).

<p align="center">
  <a href="docs/capturas/01-home.png"><img src="docs/capturas/01-home.png" width="170" alt="Home screen"></a>
  <a href="docs/capturas/03-frases.png"><img src="docs/capturas/03-frases.png" width="170" alt="Formar Frases"></a>
  <a href="docs/capturas/07-abecedario.png"><img src="docs/capturas/07-abecedario.png" width="170" alt="Abecedario"></a>
  <a href="docs/capturas/08-memorama.png"><img src="docs/capturas/08-memorama.png" width="170" alt="Memorama game"></a>
</p>

## 🔒 Privacy

- No sign-up, no accounts, no ads, no analytics, no cookies, no external telemetry.
- Settings, schedules and progress live in `localStorage` on the device.
- The web version is a static PWA (GitHub Pages); the desktop/Android app is built with Tauri and
  runs **offline**. Network is only used for optional features (e.g. downloading a missing
  ARASAAC pictogram or checking whether a newer release exists).

## 🛠 Tech stack

- **Tauri 2** + **Rust** for desktop (Windows, Linux, macOS) and Android; **PWA** for the web.
- **Local neural voice**: [Kitten TTS 2 Nano](https://huggingface.co/KittenML/kitten-tts-2-nano)
  (int4 ONNX, voice *Sofia*, ~9.4 MB embedded, Apache-2.0) with phonemes precomputed by
  **espeak-ng** (es-419). No cloud TTS.
- **Offline speech recognition**: [Vosk](https://alphacephei.com/vosk/) / Kaldi small Spanish
  model (Apache-2.0) and **Vosk-Browser** (WASM) on the web.
- **ONNX Runtime** (Rust `ort` / ONNX Runtime Web), **jsPDF** for PDF export, **PWA** offline cache.
- **Pictograms**: [ARASAAC](https://arasaac.org) (CC BY-NC-SA) plus a few own/AI-generated images
  listed in *Créditos y licencias* inside the app.

## 📜 License and attribution

**PictoAmigos is free software** released under the **GNU GPL-3.0-or-later** license
(see [`LICENSE`](LICENSE)). You can use, study, modify and redistribute it under the same license.

⚠️ **ARASAAC pictograms** are © Gobierno de Aragón, created by **Sergio Palao**, under
**Creative Commons BY-NC-SA** — non-commercial use, attribution and share-alike required.
Mandatory attribution notice (kept verbatim in the Spanish README and in the app):

> *Autor pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC (BY-NC-SA). Propiedad: Gobierno de Aragón (España).*

Some images are **not** from ARASAAC: five AI-generated pictograms (SDXL), the counting-hands
drawings and the ABC pictogram (own work). The full credits, licenses and third-party notices
(ONNX Runtime, Tauri, jsPDF, KittenML, Vosk, SDXL outputs, etc.) are in the app under
*Créditos y licencias* and summarised in the Spanish README.

When redistributing the app, keep the `LICENSE`, this attribution and the ARASAAC notice.

## 🐛 Issues, contributions and documentation

- **Report a bug / suggest an idea:** the pinned guide
  [«Cómo reportar una falla»](https://github.com/MusiCrazyJavier/pictoamigos/issues/4) explains
  what to include (Spanish, simple language). Issues and PRs in English are welcome too.
- **Documentation** (Spanish): [`README.md`](README.md) ·
  [`docs/DOCUMENTACION.md`](docs/DOCUMENTACION.md) · [`docs/INVESTIGACION.md`](docs/INVESTIGACION.md) ·
  [`docs/DIFUSION.md`](docs/DIFUSION.md) (distribution channels).
- **Build from source:** see the Spanish README (*Compilar desde el código*) and
  `src-tauri/` (Tauri 2, Rust) + `logica/` (pure Rust logic, compiled to WASM for the web).
- **Security:** see [`SECURITY.md`](SECURITY.md).

## 🙏 Thanks

Thanks to **@auroraelizondo760827** for testing releases and reporting issues, and to the
KittenML, Vosk, ARASAAC and Tauri communities.

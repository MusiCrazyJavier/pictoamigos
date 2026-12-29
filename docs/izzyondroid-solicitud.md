# Solicitud de inclusión en IzzyOnDroid — respuestas listas

1. Entra a **<https://codeberg.org/IzzyOnDroid/repodata/issues/new/choose>** con tu cuenta
   de Codeberg iniciada.
   *(El botón normal «Nueva incidencia» de `/issues/new` abre un formulario en blanco porque
   el repo permite incidencias en blanco; la lista de plantillas está en `/issues/new/choose`.)*
2. Elige la plantilla **App Inclusion Request**.
3. Rellena los campos con lo que está abajo. El título lo trae la plantilla como
   `[AppRequest] <App Name>`: cámbialo a **`[AppRequest] PictoAmigos`**.

## Guidelines (casillas)

- [x] I am the developer of the app.
- [x] The app complies with the App Inclusion Policy.
- [x] The app is not already listed in the repo or issue tracker.
- [x] The Fastlane folder is available in the app's repo.

## App meta-data

- **Link to the source code:** `https://github.com/MusiCrazyJavier/pictoamigos`
- **Link to app in another app store:** *(dejar vacío; no está en Play Store ni en otras tiendas)*
- **License used:** `GPL-3.0-or-later`
- **Categories:** `Science & Education`
- **Summary:**

  ```text
  PictoAmigos is a free, ad-free AAC app for autistic children with ARASAAC pictograms and on-device speech in Spanish (Mexico). It works offline and includes sentence building, visual schedules, printable sheets, pronunciation practice and learning games.
  ```

- **Description:**

  ```text
  PictoAmigos is a free, ad-free augmentative and alternative communication (AAC) app for autistic children. The interface and voice are in Spanish (Mexico). It is a beta (0.3.x) and is available for Android (arm64, Android 7+), Windows, Linux, macOS and as an installable PWA.

  Features:
  - Pictogram levels with on-device speech (ARASAAC pictograms, CC BY-NC-SA, attribution included).
  - Sentence building (3–4 words) with the sentence read aloud.
  - Alphabet board with all 27 Spanish letters and their spoken names.
  - Pronunciation practice with on-device speech recognition (Vosk/Kaldi, works offline).
  - Visual schedules ("First – Then"), printable pictogram sheets (2×3, 3×4, 4×6) and PDF export.
  - Communication board (Pizarra) with pictogram search, and an emotions section.
  - Games: Memory, Puzzle, Find the Letter, Attention paths.
  - Search of the full ARASAAC catalogue (Advanced content).
  - All speech is synthesized on-device with Kitten TTS 2 (ONNX, ~9.4 MB model bundled); no cloud TTS.

  Privacy and network: no accounts, no ads, no analytics, no trackers, no Google Play Services. Settings, schedules and progress stay in localStorage on the device. The app works offline. Network access is optional only: GitHub API to check whether a newer version exists (on Android it opens the repository page to download; no silent self-update) and the public ARASAAC image CDN (`static.arasaac.org`) as a fallback when a bundled pictogram is missing (no ARASAAC API calls at runtime).

  License: GPL-3.0-or-later. Built with Tauri 2 and Rust; dependencies are free/open source (Rust crates, ONNX Runtime MIT, Kitten TTS 2 Apache-2.0, Vosk Apache-2.0, jsPDF MIT, AndroidX). Assets: ARASAAC pictograms (CC BY-NC-SA 4.0), counting-hands drawings and the ABC pictogram (own work), 5 AI-generated pictograms and 12 SDXL-generated scene illustrations (listed in the in-app credits).
  ```

## Technical instructions

- **Build instructions:**

  ```text
  Prerequisites:
  - Rust 1.100.1 (rustup; pinned by rust-toolchain.toml)
  - Rust target: rustup target add aarch64-linux-android
  - JDK 21
  - Node.js 20 and Tauri CLI 2: npm install -g @tauri-apps/cli@^2
  - Android SDK with platform android-37.0 (compileSdk 37), build-tools 35.0.0 and NDK 27.0.12077973; set ANDROID_HOME and NDK_HOME to it.

  Build from the repository root:
    export ANDROID_HOME=/path/to/android-sdk
    export NDK_HOME=$ANDROID_HOME/ndk/27.0.12077973
    npm install -g @tauri-apps/cli@^2
    # Gradle invokes `cargo tauri android android-studio-script`.
    # Either install the Rust CLI:
    #   cargo install tauri-cli --version "^2" --locked
    # or create the cargo-tauri wrapper the CI uses:
    #   printf '#!/bin/sh\n[ "$1" = tauri ] && shift\nexec "%s" "$@"\n' "$(command -v tauri)" > ~/.cargo/bin/cargo-tauri && chmod +x ~/.cargo/bin/cargo-tauri
    cargo tauri android build --target aarch64 --apk

  Output: src-tauri/gen/android/app/build/outputs/apk/

  Notes:
  - `beforeBuildCommand` in src-tauri/tauri.conf.json runs `cargo run --release --manifest-path tools/picto-tools/Cargo.toml --bin preparar-dist -- --nivel completo` to generate dist/ before packaging.
  - Without src-tauri/gen/android/app/key.properties, the release APK is signed with the debug key (installable for testing). The official APK on GitHub Releases is signed with the author's keystore, injected from repository secrets in CI.
  - The Android project is committed under src-tauri/gen/android (generated with `tauri android init`).
  - CI workflow (desktop + Android): https://github.com/MusiCrazyJavier/pictoamigos/blob/main/.github/workflows/build.yml
  ```

## AI Tools Usage

- **Assistance Level:** `Substantial – Used throughout development`
- **"AI" Tool(s):**
  `DeepSeek V4.1 Flash (opencode-go), MiMo (opencode-go), Qwen3.8 Flash Next (Strata), OpenCode; SDXL via ComfyUI for some image assets`
- **What did the tools help with, and how?**

  ```text
  AI coding assistants were used throughout development for code suggestions, refactoring, debugging, tests, documentation and review. The human author reviewed and edited the output, made the design decisions and tested each version on a real Android phone and on desktop before release. SDXL (via ComfyUI) generated 12 scene illustrations and 5 own pictograms used as image assets; these are credited in the app's credits screen. ARASAAC pictograms and the rest of the artwork are not AI-generated.
  ```

- **AI Accountability:** marcar las dos casillas (el autor humano revisó/editó las salidas y probó
  manualmente los cambios) si es cierto en tu caso.

## Further Notices

```text
- Interface and voice are in Spanish (Mexico) only.
- Releases are GitHub pre-releases tagged `v-app-vX.Y.Z`; the APK asset is `3-PictoAmigos-<version>-Android.apk` (arm64; versionCode 3030 for 0.3.30).
- Network use is optional only: GitHub API (`api.github.com`) for the version check and the ARASAAC image CDN (`static.arasaac.org`) as a fallback for missing bundled pictograms (no ARASAAC API calls at runtime).
- Bundled ARASAAC pictograms are CC BY-NC-SA 4.0 (attribution: Sergio Palao, ARASAAC, Gobierno de Aragón); the app is free and non-commercial. Five AI-generated pictograms and 12 SDXL scenes are own assets listed in the in-app credits.
- I am the developer of the app.
```

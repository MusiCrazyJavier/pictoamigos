# audio/ — MP3 de la voz (E3: vacío a propósito)

Tras la **Fase E3** («sacar los MP3 de una vez») esta carpeta queda **vacía**:
la voz de la app es el modelo **local KittenTTS2** empaquetado en el binario
(`src-tauri/src/voz.rs`), que sintetiza los13.509 textos de
`js/data/fonemas.js` sin necesitar un MP3 por palabra.

**Lo que volverá aquí (Fase E2):** solo las **excepciones** — las palabras
para las que KittenTTS no pronuncie bien y se genere con **Pocket TTS
español6L** (herramienta `tools/generar-audios.py`). Cada MP3 que entre debe
venir con su entrada en `js/data/sonidos.js` (hoy vacío) y con su fichero en
esta carpeta: la herramienta `--desde-fichero` hace ambas cosas.

La web/PWA, al no poder ejecutar ONNX, usa la **voz del dispositivo**
(Web Speech API) — ver `js/audio.js` → SECCIÓN: VOZ-LOCAL-KITTEN.

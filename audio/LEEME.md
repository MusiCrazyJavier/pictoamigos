# audio/ — audios pregrabados (vacío a propósito desde la E3)

Tras la **Fase E3** («sacar los MP3 de una vez») esta carpeta queda **vacía**:
la voz de la app es el modelo **local KittenTTS2** embebido en el binario
(`src-tauri/src/voz.rs`), que sintetiza la voz a partir de los fonemas de
`js/data/fonemas.js` sin necesitar un audio por palabra.

**La Fase E2 (excepciones pregrabadas) está APLAZADA** (21/12/2026): solo
volvería aquí un MP3 si alguna palabra no se entendiera con la voz local; se
generaría con `tools/generar-audios.py` (herramienta dormida) y habría que
añadir su entrada a `js/data/sonidos.js` (hoy vacío).

La web usa la voz del dispositivo (Web Speech API); también puede cargar el
mismo modelo KittenTTS2 en WASM si se elige «Voz local» (E3-web, ver
`js/voz-worker.js`).

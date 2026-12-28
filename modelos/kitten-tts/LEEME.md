# modelos/kitten-tts — KittenTTS 2 Nano (español, int4)

Motor de voz **local** de PictoAmigos (Fase E). **Desde la Fase E3 es la voz
de la app**: lo usa el comando Tauri `sintetizar` de `src-tauri/src/voz.rs`
(Rust + ONNX, pesos embebidos con `include_bytes!`). En la web lo usa
`js/voz-worker.js` (WASM, E3-web). `src-tauri/examples/kitten_spike.rs` fue
la primera prueba del puerto a Rust.

| Fichero | Tamaño | Qué es |
|---|---|---|
| `kitten_tts_2_nano_es_int4.onnx` | 8,4 MB | Pesos en int4 (opset 21 → onnxruntime ≥ 1.20) |
| `sofia-style.bin` | 522 KB | Vector de estilo de la voz **Sofia**: `(510, 256)` float32 little-endian, extraído de `voices_es.npz` |
| `vocab.json` | 1,3 KB | Símbolo → id (159 símbolos IPA) |

Total: **~9,4 MB**.

## Origen y licencia

- Modelo: [`KittenML/kitten-tts-2-nano`](https://huggingface.co/KittenML/kitten-tts-2-nano)
  (idioma `es`, pesos `int4`).
- **Licencia: Apache-2.0** (model card de KittenML) — compatible con la
  GPL-3.0-or-later de PictoAmigos y con el «gratuito para siempre».
  Acreditación: © Kitten ML, Apache-2.0.
- La voz Sofia es una de las4 voces de `voices_es.npz` (Sofia, Elena, Pablo,
  Mateo); solo se empaqueta la de Sofia.
- Los fonemas NO van aquí: los precalcula `tools/fonemas.py` con espeak-ng
  **es-419** (ver `js/data/fonemas.js` y la cabecera de esa herramienta, con
  el contrato completo de inferencia).

## Regenerar (si algún día se cambia de modelo)

```bash
# el .onnx y el vocab.json salen de la caché de HuggingFace:
uv run --with kittenml python -c "from huggingface_hub import snapshot_download; print(snapshot_download('KittenML/kitten-tts-2-nano'))"
# el estilo de Sofia, desde voices_es.npz (ver el script en el historial de E1a/E1b)
```

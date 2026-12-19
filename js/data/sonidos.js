/* ============================================================================
   SECCIÓN: SONIDOS-LOCALES  (js/data/sonidos.js — GENERADO, no editar)
   ---------------------------------------------------------------------------
   Qué controla: los MP3 de voz incluidos en la app.

   VACÍO A PROPÓSITO desde la FASE E3 («sacar los MP3 de una vez»): la voz
   de la app es el modelo LOCAL KittenTTS2 empaquetado en el binario
   (js/audio.js → SECCIÓN: VOZ-LOCAL-KITTEN), que sintetiza los 13.509
   textos de js/data/fonemas.js sin necesitar un MP3 por palabra. La web,
   al no poder ejecutar ONNX, usa la voz del dispositivo (Web Speech API).

   QUÉ VUELVE AQUÍ (Fase E2): solo las EXCEpciones — las palabras para las
   que KittenTTS no pronuncie bien y se generen con Pocket TTS español6L.
   Cada excepción entra a la vez en audio/ (ver audio/LEEME.md) y aquí;
   lo escribe tools/generar-audios.py (--desde-fichero).

   Regenerar o añadir excepciones:
       python3 tools/generar-audios.py --motor piper --desde-fichero lista.txt
   y después sube CACHE_VERSION en sw.js (SECCIÓN: PWA-OFFLINE).
   ========================================================================== */
window.SONIDOS = {};

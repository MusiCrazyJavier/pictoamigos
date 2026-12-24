/* ============================================================================
   SECCIÓN: VERSIÓN  (js/data/version.js)
   ---------------------------------------------------------------------------
   Qué controla: el número de versión que se enseña en la app (pantalla de
   carga y final de Ajustes). Se muestra también en la web y en el escritorio.

   Cómo actualizar: NO editar a mano. Lo reescribe tools/picto-tools (bin preparar-dist)
   a partir de src-tauri/tauri.conf.json en cada compilación, así que siempre
   coincide con la versión del empaquetado y del release.
   ========================================================================== */
window.__VERSION__ = "0.3.17";

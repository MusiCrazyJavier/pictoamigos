/* ============================================================================
   SECCIÓN: PANTALLA-ANDROID (PantallaPlugin.kt) — «que se oculte el notch»
   ---------------------------------------------------------------------------
   Qué hace: permite que la app se dibuje BAJO el recorte de la pantalla
   (notch / agujero de la cámara) en las DOS orientaciones. Sin esto, el
   sistema mete la ventana a un lado del recorte y se pierde ese espacio (en
   horizontal es donde más se nota: ahí el recorte va a un costado y la escena
   de Formar Frases se queda corta).

   Se combina con `android:windowFullscreen` en values/themes.xml, que oculta
   la barra de estado (reloj/batería) y es lo que gana el espacio de arriba.
   Además, `completa()` la oculta TAMBIÉN POR CÓDIGO: si el tema aplicado no
   es el esperado (qualifier de noche o de OEM), el flag no llega y la app «se
   queda igual» — así no dependemos de que el tema acierte.

   Registro (las MISMAS tres piezas que ImprimirPlugin, todas necesarias):
     · Rust: `api.register_android_plugin("com.franciscojavier.pictoamigos",
       "PantallaPlugin")` en src-tauri/src/lib.rs.
     · Permisos: plugin «inline» en src-tauri/build.rs → permiso
       `pantalla:default` en capabilities/default.json (si no, el ACL de Tauri
       rechaza el comando en runtime, no al compilar).
     · R8: `-keep class ...PantallaPlugin` en gen/android/app/pictoamigos.pro
       (en release R8 la borraría por reflexión y el fallo solo saldría en el
       teléfono).
   ============================================================================ */
package com.franciscojavier.pictoamigos

import android.app.Activity
import android.os.Build
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin

@TauriPlugin
class PantallaPlugin(private val activity: Activity) : Plugin(activity) {

    /**
     * Habilita el modo SHORT_EDGES: la ventana puede ocupar también la zona
     * del recorte. Se llama desde js/main.js al arrancar (solo en Android).
     */
    @Command
    fun completa(invoke: Invoke) {
        try {
            // ---1) la ventana puede ocupar también la zona del recorte ---
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                // Hay que LEER y REESCRIBIR los atributos: cambiar solo el
                // campo no le avisa a la ventana y no se aplica.
                val attrs = activity.window.attributes
                attrs.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                activity.window.attributes = attrs
            }

            /* ---2) OCULTAR la barra de estado TAMBIÉN por código ---
               El tema (values/themes.xml) ya la oculta al arrancar, pero eso
               solo vale mientras el tema aplicado sea EL QUE ESPERAMOS: si
               aparece un values-night/, un qualifier de OEM o una ROM que
               cambia el tema, la app «se queda igual» (reportado en la 0.3.13,
               cuando el theme de plantilla night sobrescribía el fullscreen).
               Esto lo garantiza sea cual sea el tema. Es el mismo efecto, así
               que no hay parpadeo: si el tema ya la ocultó, hide() no cambia
               nada. La barra de NAVEGACIÓN no se toca (no tapa nada). */
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val ctrl = activity.window.insetsController
                ctrl?.hide(WindowInsets.Type.statusBars())
                // al deslizar desde arriba aparece un instante y se va sola
                ctrl?.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            } else {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
            }

            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject("no se pudo ajustar la pantalla: " + (e.message ?: ""))
        }
    }
}

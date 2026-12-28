/* ============================================================================
   SECCIÓN: VIBRACION-ANDROID (VibrarPlugin.kt) — vibración al tocar
   ---------------------------------------------------------------------------
   Qué hace: vibración nativa para dar la sensación de tocar algo al elegir
   un punto (Atención), coger una pieza (Pizarra / Puzzle) o acertar en la
   práctica de pronunciación. La duración y la amplitud las decide js/ui.js
   según el nivel elegido en Ajustes → Vibración (apagada/suave/normal/fuerte).

   ¿Por qué hace falta un plugin nativo? `navigator.vibrate()` NO funciona en
   el WebView de Android (Chromium lo deja silencioso en WebView aunque esté
   el permiso VIBRATE). Por eso se llama a `plugin:vibrar|tick` desde js/ui.js
   → UI.vibrar() y en la web normal se usa navigator.vibrate como respaldo.

   Registro (las MISMAS tres piezas que PantallaPlugin, todas necesarias):
     · Rust: `tauri::plugin::Builder::new("vibrar")` en src-tauri/src/lib.rs
       llama a `api.register_android_plugin("com.franciscojavier.pictoamigos",
       "VibrarPlugin")`.
     · Permisos: plugin «inline» en src-tauri/build.rs → permiso
       `vibrar:default` en capabilities/default.json (si no, el ACL de Tauri
       rechaza el comando en runtime, no al compilar).
     · R8: `-keep class ...VibrarPlugin` y `...VibrarArgs` en
       gen/android/app/pictoamigos.pro (en release R8 los borraría por
       reflexión y el fallo solo saldría en el teléfono).
   ============================================================================ */
package com.franciscojavier.pictoamigos

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin

@InvokeArg
class VibrarArgs {
    /** Duración en milisegundos (1..200). */
    var duracion: Int = 30
    /** Amplitud 1..255 (si el móvil no la soporta, Android usa la de defecto). */
    var amplitud: Int = 200
}

@TauriPlugin
class VibrarPlugin(private val activity: Activity) : Plugin(activity) {

    /**
     * Da una vibración. En Android 12+ se usa VibratorManager; en versiones
     * anteriores, el Vibrator del sistema. Si los argumentos no llegan o no
     * se pueden leer, usa los valores por defecto para que la vibración no
     * se pierda por un problema de serialización.
     */
    @Command
    @Suppress("DEPRECATION")
    fun tick(invoke: Invoke) {
        var ms = 30L
        var amplitud = 200
        try {
            val args = invoke.parseArgs(VibrarArgs::class.java)
            ms = args.duracion.coerceIn(1, 200).toLong()
            amplitud = args.amplitud.coerceIn(1, 255)
        } catch (_: Exception) {
            // argumentos ausentes/ilegibles: se usan los valores por defecto
        }
        try {
            val vibrador: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val gestor = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                gestor?.defaultVibrator
            } else {
                activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrador == null || !vibrador.hasVibrator()) {
                invoke.reject("Este dispositivo no tiene vibrador")
                return
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    vibrador.vibrate(VibrationEffect.createOneShot(ms, amplitud))
                } catch (_: Exception) {
                    vibrador.vibrate(ms)
                }
            } else {
                vibrador.vibrate(ms)
            }
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject("no se pudo vibrar: " + (e.message ?: ""))
        }
    }
}

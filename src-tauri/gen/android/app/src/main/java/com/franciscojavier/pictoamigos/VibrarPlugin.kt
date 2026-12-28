/* ============================================================================
   SECCIÓN: VIBRACION-ANDROID (VibrarPlugin.kt) — micro-vibración al tocar
   ---------------------------------------------------------------------------
   Qué hace: vibración corta y nativa para dar la sensación de tocar algo al
   elegir un punto (Atención) o coger una pieza (Pizarra / Puzzle). También se
   usa al acertar en la práctica de pronunciación.

   ¿Por qué hace falta un plugin nativo? `navigator.vibrate()` NO funciona en
   el WebView de Android (Chromium lo deja silencioso en WebView / exige gesto
   y aun con permiso VIBRATE no mueve el motor; la app no sentía nada). Por eso
   se llama a `plugin:vibrar|tick` desde js/ui.js → UI.vibrar() y en la web
   normal se sigue usando navigator.vibrate como respaldo.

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
    /** Duración en milisegundos (se limita a 1..80 para que sea un toque). */
    var duracion: Int = 18
}

@TauriPlugin
class VibrarPlugin(private val activity: Activity) : Plugin(activity) {

    /**
     * Da una vibración corta. En Android 12+ se usa VibratorManager; en
     * versiones anteriores, el Vibrator del sistema. La amplitud es moderada
     * (160/255) para que sea un toque suave y no un zumbido fuerte.
     */
    @Command
    @Suppress("DEPRECATION")
    fun tick(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(VibrarArgs::class.java)
            val ms = args.duracion.coerceIn(1, 80).toLong()
            val vibrador: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val gestor = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                gestor?.defaultVibrator
            } else {
                activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrador != null && vibrador.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrador.vibrate(VibrationEffect.createOneShot(ms, 160))
                } else {
                    vibrador.vibrate(ms)
                }
            }
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject("no se pudo vibrar: " + (e.message ?: ""))
        }
    }
}

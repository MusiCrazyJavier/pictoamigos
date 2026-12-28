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
import android.media.AudioManager
import android.os.Build
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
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

    @Suppress("DEPRECATION")
    private fun obtenerVibrador(): Vibrator? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val gestor = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            gestor?.defaultVibrator
        } else {
            activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }

    /**
     * Da una vibración. En Android 12+ se usa VibratorManager; en versiones
     * anteriores, el Vibrator del sistema. Si los argumentos no llegan o no
     * se pueden leer, usa los valores por defecto para que la vibración no
     * se pierda por un problema de serialización.
     *
     * ANDROID 13+ (API 33): se pasa VibrationAttributes con USAGE_ACCESSIBILITY
     * (o USAGE_HARDWARE_FEEDBACK con ahorro de batería). Motivo: AOSP pone
     * USAGE_TOUCH a intensidad OFF si el sistema tiene desactivada la
     * «vibración táctil» (HAPTIC_FEEDBACK_ENABLED=0) e ignora TODO uso salvo
     * ACCESSIBILITY si VIBRATE_ON=0. La vibración de accesibilidad NO la
     * desactiva el ajuste de háptica (AOSP: «A11y is not disabled by any
     * haptic feedback setting») y es la única permitida con VIBRATE_ON=0.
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
            val vibrador = obtenerVibrador()
            if (vibrador == null || !vibrador.hasVibrator()) {
                invoke.reject("Este dispositivo no tiene vibrador")
                return
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val pm = activity.getSystemService(Context.POWER_SERVICE) as? PowerManager
                val usage = if (pm?.isPowerSaveMode == true) {
                    VibrationAttributes.USAGE_HARDWARE_FEEDBACK
                } else {
                    VibrationAttributes.USAGE_ACCESSIBILITY
                }
                try {
                    vibrador.vibrate(
                        VibrationEffect.createOneShot(ms, amplitud),
                        VibrationAttributes.createForUsage(usage)
                    )
                } catch (_: Exception) {
                    vibrador.vibrate(VibrationEffect.createOneShot(ms, amplitud))
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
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

    /** Diagnóstico para el botón «Probar vibración» de Ajustes. */
    @Command
    @Suppress("DEPRECATION")
    fun estado(invoke: Invoke) {
        try {
            val cr = activity.contentResolver
            val haptica = Settings.System.getInt(cr, Settings.System.HAPTIC_FEEDBACK_ENABLED, 1) != 0
            val vibrar = Settings.System.getInt(cr, Settings.System.VIBRATE_ON, 1) != 0
            val pm = activity.getSystemService(Context.POWER_SERVICE) as? PowerManager
            val am = activity.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            val vibrador = obtenerVibrador()
            val info = mapOf<String, Any>(
                "sdk" to Build.VERSION.SDK_INT,
                "tieneVibrador" to (vibrador?.hasVibrator() ?: false),
                "amplitud" to (vibrador?.hasAmplitudeControl() ?: false),
                "haptica" to haptica,
                "vibrar" to vibrar,
                "ahorro" to (pm?.isPowerSaveMode ?: false),
                "silencio" to (am?.ringerMode == AudioManager.RINGER_MODE_SILENT),
                "modo" to (am?.ringerMode ?: -1)
            )
            invoke.resolveObject(info)
        } catch (e: Exception) {
            invoke.reject("no se pudo leer el estado: " + (e.message ?: ""))
        }
    }
}

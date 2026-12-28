# ============================================================================
# SECCIÓN: IMPRESION-ANDROID (pictoamigos.pro) — reglas R8 para el plugin
# ----------------------------------------------------------------------------
# El build de release usa `optimization { enable = true }` (R8) y Tauri llega
# a ESTA clase por reflexión (register_android_plugin → Class.forName). R8 no
# ve ese uso y podría borrarla o renombrarla: el error solo saldría al
# ejecutar el comando en el teléfono, no al compilar.
#
# El fichero lo coge app/build.gradle.kts con `proguardFiles(fileTree(".")
# { include("**/*.pro") })`.
# ============================================================================

# Anotaciones que lee el framework de plugins de Tauri (@TauriPlugin, @Command,
# @InvokeArg): tienen que seguir visibles por reflexión.
-keepattributes *Annotation*
-keep class app.tauri.annotation.** { *; }
-keep class app.tauri.plugin.** { *; }

# El plugin y sus argumentos (parseArgs los instancia por reflexión).
# SECCIÓN: PANTALLA-ANDROID — R8 la borraría por reflexión (el fallo solo
# saldría en el teléfono, no al compilar)
-keep class com.franciscojavier.pictoamigos.PantallaPlugin { *; }

-keep class com.franciscojavier.pictoamigos.ImprimirPlugin {
    public <init>(android.app.Activity);
    public <methods>;
}
-keep class com.franciscojavier.pictoamigos.ImprimirArgs { *; }

# SECCIÓN: VIBRACION-ANDROID — mismo motivo: R8 borraría VibrarPlugin/VibrarArgs
# por reflexión y el fallo solo saldría en el teléfono.
-keep class com.franciscojavier.pictoamigos.VibrarPlugin {
    public <init>(android.app.Activity);
    public <methods>;
}
-keep class com.franciscojavier.pictoamigos.VibrarArgs { *; }

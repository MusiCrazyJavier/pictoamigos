/* ============================================================================
   SECCIÓN: IMPRESION-ANDROID (ImprimirPlugin.kt) — issue #3
   ---------------------------------------------------------------------------
   Qué hace: imprime la hoja de pictogramas con el SISTEMA DE IMPRESIÓN DEL
   TELÉFONO (PrintManager). Es la respuesta al issue #3: en Android el WebView
   no implementa `window.print()` (wry lo deja como un no-op), así que el botón
   «Imprimir ahora» no hacía nada.

   Cómo funciona:
     · JavaScript genera el PDF (jsPDF, misma hoja Carta con la cita de
       ARASAAC) y lo manda en base64 a `plugin:imprimir|pdf`.
     · Este plugin lo entrega a PrintManager con un PrintDocumentAdapter que
       escribe esos bytes tal cual: el sistema abre su diálogo (elegir
       impresora o «Guardar como PDF») y él se encarga del resto.
     · El adapter solo tiene que decir "1 página" (la hoja es de una sola
       página, igual que al imprimir desde el navegador).

   Registro (dos mitades, ambas necesarias):
     · Rust: `tauri::plugin::Builder::new("imprimir")` en src-tauri/src/lib.rs
       llama a `api.register_android_plugin("com.franciscojavier.pictoamigos",
       "ImprimirPlugin")` (el primer argumento es ESTE package).
     · Permisos: el plugin es «inline», se declara en src-tauri/build.rs con
       `InlinedPlugin::commands(&["pdf"])` → permiso `imprimir:default` en
       capabilities/default.json. Sin eso, el ACL de Tauri rechaza el comando.
   ============================================================================ */
package com.franciscojavier.pictoamigos

import android.app.Activity
import android.content.Context
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.util.Base64
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.io.FileOutputStream

@InvokeArg
class ImprimirArgs {
    lateinit var bytes: String      // el PDF en base64
    var titulo: String = "PictoAmigos"
}

@TauriPlugin
class ImprimirPlugin(private val activity: Activity) : Plugin(activity) {

    /** Entrega el PDF al sistema de impresión del teléfono. */
    @Command
    fun pdf(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(ImprimirArgs::class.java)
            val datos = Base64.decode(args.bytes, Base64.DEFAULT)
            val gestor = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager

            val adaptador = object : PrintDocumentAdapter() {

                /* Ojo con la firma: la que es ABSTRACTA es la de CINCO
                   argumentos (lleva `extras: Bundle`); la de cuatro no existe
                   y el compilador la rechaza. PrintDocumentInfo.Builder solo
                   toma el TÍTULO: la página se pone con setPageCount(1). */
                override fun onLayout(
                    viejos: PrintAttributes?,
                    nuevos: PrintAttributes?,
                    cancelacion: CancellationSignal?,
                    callback: LayoutResultCallback?,
                    extras: Bundle?
                ) {
                    // Una sola página: la hoja Carta con la cita de ARASAAC.
                    val info = PrintDocumentInfo.Builder(args.titulo)
                        .setPageCount(1)
                        .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .build()
                    callback?.onLayoutFinished(info, true)
                }

                override fun onWrite(
                    paginas: Array<out PageRange>?,
                    destino: ParcelFileDescriptor,
                    cancelacion: CancellationSignal?,
                    callback: WriteResultCallback
                ) {
                    try {
                        // El PDF ya viene cerrado y paginado desde jsPDF: solo
                        // se vuelca tal cual. Se hace FLUSH pero NO se cierra
                        // el descriptor: es del sistema y él lo cierra tras el
                        // callback (cerrarlo dos veces da EBADF).
                        val salida = FileOutputStream(destino.fileDescriptor)
                        salida.write(datos)
                        salida.flush()
                        callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                    } catch (e: Exception) {
                        callback.onWriteFailed(e.message ?: "No se pudo escribir el PDF")
                    }
                }
            }

            // Sin filtros de impresión: el sistema muestra su diálogo (elegir
            // impresora, guardar como PDF, compartir…).
            gestor.print(args.titulo, adaptador, PrintAttributes.Builder().build())
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject(e.message ?: "No se pudo imprimir")
        }
    }
}

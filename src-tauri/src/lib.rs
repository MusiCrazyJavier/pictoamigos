/* ============================================================================
   SECCIÓN: EMPACADO-TAURI — punto de entrada (escritorio + móvil).
   La app es 100% web (ver index.html): Tauri solo la empaqueta en un
   ejecutable que usa el WebView del sistema, así que NO lleva un navegador
   pesado dentro (5-15 MB en vez de ~180 MB de Electron).

   PERMISOS: sin este manejador, WebKitGTK deniega el micrófono y la
   práctica de pronunciación falla con NotAllowedError. Aquí se concede
   SOLO el micrófono (se usa únicamente en el propio dispositivo para
   practicar la pronunciación); el resto queda a criterio del sistema.
   ========================================================================== */

use tauri::webview::{PermissionKind, PermissionResponse};

/* SECCIÓN: VOZ-LOCAL — KittenTTS2 como motor de voz empaquetado (Fase E1b). */
mod voz;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // RENDERIZADO SEGURO (solo escritorio Linux/Wayland): el renderizador
    // DMABUF de WebKitGTK aborta el proceso web al repintar (p. ej. al pasar
    // el ratón por una tarjeta) y la ventana entera se cierra sin aviso.
    // Se desactiva DMABUF y se usa el renderizado por software/cairo, que es
    // estable. NO afecta a la versión web/PWA (esto solo corre en el binario
    // empaquetado; el navegador nunca ejecuta este código).
    // Documentado: https://webkitgtk.org/blog/2024/... (crashes en Wayland)
    #[cfg(all(target_os = "linux", not(target_os = "android")))]
    {
        if std::env::var_os("WAYLAND_DISPLAY").is_some()
            && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none()
        {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
        // Respaldo manual: si con el anterior aún se cierra, lanzar con
        //   WEBKIT_DISABLE_COMPOSITING_MODE=1 ./PictoAmigos...
        // (No se fuerza por defecto: puede afectar al desplazamiento.)

        // PYTHONHOME DEL APPIMAGE: el AppRun apunta a un Python sin stdlib
        // ("ModuleNotFoundError: No module named 'encodings'"), así que
        // gst-plugin-scan muere y GStreamer vuelve a escanear plugins en cada
        // uso → el primer clic en una tarjeta tardaba 9-10 s. Se quitan esas
        // variables para que el escaneo use el Python del sistema (o falle
        // limpio y pase de largo el plugin de Python, que la app no usa).
        std::env::remove_var("PYTHONHOME");
        std::env::remove_var("PYTHONPATH");
    }

    tauri::Builder::default()
        // SECCIÓN: UPDATER — «Actualizar ahora» de verdad (Windows/macOS/
        // Linux): comprueba plugins.updater.endpoints, baja el instalador
        // firmado, lo ejecuta y reinicia. Se registra en `setup` porque solo
        // existe en escritorio (en Android/iOS la actualización es la tienda).
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                app.handle().plugin(tauri_plugin_process::init())?;
            }
            Ok(())
        })
        // SECCIÓN: OPENER — enlaces externos (<a target="_blank">): el gatito
        // de GitHub de Ajustes y el botón «Actualizar ahora». Sin este plugin,
        // Tauri los DESCARTA en silencio (el autor: «las versiones de Android,
        // Windows y AppImage no mandan al repositorio»).
        .plugin(tauri_plugin_opener::init())
        // SECCIÓN: GUARDAR-PDF — «Guardar como…» (dialog) y escritura (fs) del
        // botón «Exportar PDF». Sin estos dos, el WebView de la app NO hace
        // nada con un `<a download>` de un blob (el autor: «PDF guardado:
        // undefined» y el fichero no aparecía). En Android el selector entrega
        // un content:// y el fs lo resuelve con el SAF.
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // SECCIÓN: IMPRESION-ANDROID — «Imprimir ahora» con el sistema de
        // impresión del TELÉFONO (issue #3: en Android window.print() es un
        // no-op). El código vive en Kotlin:
        // gen/android/.../ImprimirPlugin.kt y solo se registra en Android;
        // en escritorio y en la web se sigue usando window.print().
        .plugin(
            tauri::plugin::Builder::new("imprimir")
                .setup(|_app, api: tauri::plugin::PluginApi<tauri::Wry, ()>| {
                    #[cfg(target_os = "android")]
                    api.register_android_plugin(
                        "com.franciscojavier.pictoamigos",
                        "ImprimirPlugin",
                    )?;
                    // En escritorio no se usa (el plugin es de Android):
                    // se toma prestado para no dejar el aviso de variable
                    // sin usar.
                    #[cfg(not(target_os = "android"))]
                    let _ = &api;
                    Ok(())
                })
                .build(),
        )
        // SECCIÓN: PANTALLA-ANDROID — recorte/notch (PantallaPlugin).
        //
        // OJO (así se rompió la impresión en la 0.3.13): CADA plugin de
        // Android necesita SU `Builder::new("<nombre>")`. `register_android_plugin`
        // registra la clase de Kotlin bajo `self.name`, es decir, el nombre del
        // plugin RUSTO donde se llama (tauri/src/plugin/mobile.rs:
        // `let plugin_name = self.name;`). Al meter las DOS llamadas dentro del
        // setup de "imprimir", PantallaPlugin se cargaba TAMBIÉN como
        // "imprimir" y pisaba a ImprimirPlugin → `plugin:imprimir|pdf` dejó de
        // encontrar el comando («se perdió la impresión nativa») y "pantalla"
        // no existía en ningún sitio («el notch no se aplicó»). DOS síntomas,
        // UN fallo. Cada uno en su propio builder, igual que en build.rs
        // (InlinedPlugin "imprimir" + "pantalla") y en capabilities.
        //
        // Además, cada llamada necesita SU `#[cfg(target_os = "android")]`: el
        // atributo solo cubre la sentencia siguiente y sin él este crate no
        // compila en escritorio (`register_android_plugin` solo existe ahí).
        .plugin(
            tauri::plugin::Builder::new("pantalla")
                .setup(|_app, api: tauri::plugin::PluginApi<tauri::Wry, ()>| {
                    #[cfg(target_os = "android")]
                    api.register_android_plugin(
                        "com.franciscojavier.pictoamigos",
                        "PantallaPlugin",
                    )?;
                    #[cfg(not(target_os = "android"))]
                    let _ = &api;
                    Ok(())
                })
                .build(),
        )
        // SECCIÓN: VIBRACION-ANDROID — micro-vibración nativa (VibrarPlugin.kt).
        // Va en SU propio Builder::new("vibrar"): register_android_plugin usa
        // self.name (el nombre del plugin RUSTO), así que meterlo en otro
        // builder pisaría el plugin de aquel (ver trampa en AGENTS).
        .plugin(
            tauri::plugin::Builder::new("vibrar")
                .setup(|_app, api: tauri::plugin::PluginApi<tauri::Wry, ()>| {
                    #[cfg(target_os = "android")]
                    api.register_android_plugin(
                        "com.franciscojavier.pictoamigos",
                        "VibrarPlugin",
                    )?;
                    #[cfg(not(target_os = "android"))]
                    let _ = &api;
                    Ok(())
                })
                .build(),
        )
        // Concede el micrófono: necesario para "practicar la pronunciación".
        // (Sin este handler, wry/WebKitGTK deniega por defecto.)
        .on_permission_request(|_webview, kind| match kind {
            PermissionKind::Microphone => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        })
        // SECCIÓN: VOZ-LOCAL — Estado con la sesión ONNX de KittenTTS2
        // (se crea perezosamente en la primera síntesis) y su comando.
        .manage(voz::VozLocal::nueva())
        .invoke_handler(tauri::generate_handler![voz::sintetizar, voz::calentar])
        // APIs nativas: el micrófono (arriba) y opener (enlaces externos).
        // El resto de la lógica sigue en js/ (ver js/audio.js → SECCIÓN:
        // VOZ-LOCAL-KITTEN, que llama a `sintetizar`).
        .run(tauri::generate_context!())
        .expect("error al iniciar PictoAmigos");
}

// build-stamp: 1796882773221

/* ============================================================================
   SECCIÓN: EMPACADO-TAURI — compilación de recursos de Tauri.
   ========================================================================== */

fn main() {
    // SECCIÓN: IMPRESION-ANDROID — plugin «inline» (vive en la propia app,
    // no en un crate aparte). Sin declararlo aquí, el ACL de Tauri no tendría
    // permisos para `plugin:imprimir|pdf` y lo RECHAZARÍA en runtime.
    // `commands` genera allow-pdf/deny-pdf y el default permite todos los
    // comandos de la lista (→ imprimir:default, que va en capabilities).
    let atributos = tauri_build::Attributes::new()
        .plugin(
            "imprimir",
            tauri_build::InlinedPlugin::new()
                .commands(&["pdf"])
                .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
        )
        .plugin(
            // SECCIÓN: PANTALLA-ANDROID — dibujar bajo el recorte (ver
            // PantallaPlugin.kt). Sin declararlo aquí, el ACL rechaza el
            // comando en RUNTIME (no al compilar).
            "pantalla",
            tauri_build::InlinedPlugin::new()
                .commands(&["completa"])
                .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
        )
        .plugin(
            // SECCIÓN: VIBRACION-ANDROID — micro-vibración nativa (ver
            // VibrarPlugin.kt). Sin declararlo aquí, el ACL rechaza el comando
            // en RUNTIME (no al compilar).
            "vibrar",
            tauri_build::InlinedPlugin::new()
                .commands(&["tick", "estado"])
                .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands),
        );
    tauri_build::try_build(atributos).expect("failed to run tauri-build");

    /* SECCIÓN: BUILD-CLANG-RT (Fase E1b) — arreglo de pykeio/ort#681.
       ---------------------------------------------------------------------------
       Con `lto = true` (nuestro [profile.release]) el enlace de macOS FALLA:

         Undefined symbols for architecture arm64:
           "___isPlatformVersionAtLeast" ← objetos CoreML de ort rc.15

       Causa: ort-sys rc.15 dejó de enlazar clang_rt.osx porque Rust std
       exporta el símbolo desde la1.91 (rust-lang/rust#138944), pero el LTO
       DESCARTA esa definición cuando solo el código nativo la referencia
       (bug abierto rust-lang/rust#164915). El workaround oficial del issue
       es enlazar el runtime de clang tal como hacía rc.13; un archivo .a
       solo aporta los miembros que hagan falta, así que en el resto de
       plataformas (y en builds sin LTO) no cambia nada.

       Solo macOS: CARGO_CFG_TARGET_OS es el SO al que se COMPILA (aquí
       host = target; si alguien cruza-compila desde macOS, también aplica).
       Si clang no está en el PATH, se continua sin el arreglo (se vería en
       el enlace, no en esta build script).
    */
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        let cc = std::env::var("CC").unwrap_or_else(|_| "clang".to_string());
        if let Ok(salida) = std::process::Command::new(&cc)
            .arg("--print-search-dirs")
            .output()
        {
            if salida.status.success() {
                let texto = String::from_utf8_lossy(&salida.stdout);
                if let Some(base) = texto
                    .lines()
                    .find_map(|l| l.strip_prefix("libraries: ="))
                {
                    // clang devuelve varias rutas separadas por «:»; se
                    // aporta cada una (una -L por ruta, no la cadena junta).
                    for dir in base.split(':').filter(|d| !d.is_empty()) {
                        println!("cargo:rustc-link-search={dir}/lib/darwin");
                    }
                    println!("cargo:rustc-link-lib=clang_rt.osx");
                }
            }
        }
    }
}

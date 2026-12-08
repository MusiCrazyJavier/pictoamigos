import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

/* Firma del APK de release.
   Sin esto el release sale "unsigned" y Android no lo instala.
   Se lee `key.properties` (está en .gitignore, no se sube); si no existe,
   se firma con la clave de DEPURACIÓN para que la CI produzca siempre un
   APK instalable. Para publicar de verdad, crear el keystore con:
     keytool -genkeypair -v -keystore keystore.jks -keyalg RSA \
       -keysize 2048 -validity 10000 -alias pictoamigos
   y rellenar key.properties.                                    */
val propFirma = file("key.properties")
val cfgFirma = Properties().apply { if (propFirma.exists()) propFirma.inputStream().use { load(it) } }

android {
    compileSdk = 37
    namespace = "com.franciscojavier.pictoamigos"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.franciscojavier.pictoamigos"
        minSdk = 24
        targetSdk = 37
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    signingConfigs {
        if (cfgFirma.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(cfgFirma.getProperty("storeFile"))
                storePassword = cfgFirma.getProperty("storePassword")
                keyAlias = cfgFirma.getProperty("keyAlias")
                keyPassword = cfgFirma.getProperty("keyPassword")
            }
        }
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            // Instalable siempre: si hay keystore propio se usa; si no, la
            // clave de depuración (suficiente para probar/instalar a mano).
            signingConfig = signingConfigs.findByName("release")
                ?: signingConfigs.getByName("debug")
            optimization {
               enable = true
            }
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = file("tauri.build.gradle.kts"))

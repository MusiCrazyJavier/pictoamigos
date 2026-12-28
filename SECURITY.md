# 🔒 Política de seguridad de PictoAmigos

Gracias por ayudar a que PictoAmigos sea más seguro para quienes lo usan:
niños con TEA y sus familias.

## 📌 Versiones con soporte

PictoAmigos está en **beta**: la versión es `0.x`.

| Versión | Soporte |
|---|---|
| Última publicada en [Releases](https://github.com/MusiCrazyJavier/pictoamigos/releases) | ✅ Sí |
| Cualquier otra | ❌ No (actualízate a la última) |

Mientras dure la beta pueden haber cambios entre versiones:
usa siempre la **última**.

## 🚨 Cómo informar de una vulnerabilidad

**No abras una *issue* pública.** Avísame en privado:

👉 **[Reportar una vulnerabilidad de forma privada](https://github.com/MusiCrazyJavier/pictoamigos/security/advisories/new)**

(En GitHub: *Security* → *Report a vulnerability*.)

Si no puedes usar ese formulario, escríbeme por privado en GitHub
([@MusiCrazyJavier](https://github.com/MusiCrazyJavier)) y te paso el
formulario.

### Qué incluir en el reporte

- **Versión** exacta (la que sale en *Ajustes* y en la pantalla de carga).
- **Plataforma**: Windows, Android, Linux, macOS o navegador (PWA).
- **Pasos para reproducirlo**, lo más concreto posible.
- **Impacto**: qué podría pasar y quién se vería afectado.
- Si tienes un **poc**, mejor.

### Qué está fuera de alcance

- Reportes que necesiten **acceso físico** al dispositivo del niño.
- Problemas de **servicios de terceros** (ARASAAC, GitHub Pages, los motores
  de voz del sistema/navegador): avísame igualmente y lo tramito, pero no son de este código.
- Cosas que ya se describen en el README como limitaciones de la beta.

## 🛡️ Qué protege este proyecto

PictoAmigos **no tiene servidor, ni cuentas, ni analítica**:

- **No se recogen datos personales** de niños ni de nadie: ni nombres, ni
  edades, ni grabaciones, ni ubicación.
- Todo lo que el usuario configura se guarda **en el propio dispositivo**
  (`localStorage`) y no sale de él.
- La versión web funciona **sin conexión** y no envía nada a ningún sitio.
- Los pictogramas son de **ARASAAC** (CC BY-NC-SA) y el código es
  **GPL-3.0-or-later**: no se puede usar esta app con fines comerciales.

Por eso una vulnerabilidad aquí suele ser de dos tipos:

1. **Código malicioso en el repo o en los instaladores** (algo que se
   colara en la CI o en una dependencia).
2. **Dependencias con fallos** (Tauri, crates de Rust, actions de CI).

## 🔁 Cómo lo mantenemos

- **Dependabot alerts** y **Dependabot security updates** activados:
  avisan y abren PR cuando una dependencia tiene una vulnerabilidad.
- **Secret scanning** + **push protection**: bloquean la subida de secretos
  por accidente.
- **CI** en cada *push* a `main` (`.github/workflows/build.yml`).
- **CodeQL** (`.github/workflows/codeql.yml`): análisis de seguridad del
  código en cada *push*/PR y una vez por semana; los resultados van al
  *Security tab* del repositorio.
- **Atestación de procedencia (SLSA)**: cada instalador y el APK se
  atestiguan con `actions/attest-build-provenance` (firma con el OIDC del
  runner de la CI). Cualquiera puede comprobar que un binario salió de
  este repositorio y de este *commit*:
  ```bash
  gh attestation verify pictoamigos_*.exe -o MusiCrazyJavier/pictoamigos
  ```
- **Firmado de instaladores** *(pendiente)*: los certificados de firma de
  código (Windows/macOS) los tiene que aportar el autor; el workflow está
  previsto pero no se activa sin ellos.

## 🤝 Divulgación coordinada

Prefiero arreglarlo antes de darlo a conocer. Si me das un plazo razonable
(p. ej. **90 días**) y actualizo, lo publico después en las notas del
release. Si no hay respuesta, publícalo cuando quieras.

Si quieres que te agradezca el hallazgo en los créditos, dime cómo.

#!/bin/sh
# ============================================================================
# SECCIÓN: SERVIDOR-LOCAL-HTTPS  (servidor-https.sh) — Linux y macOS
# ---------------------------------------------------------------------------
# Arranca el servidor local por HTTPS con un clic:
#     ./servidor-https.sh
#     ./servidor-https.sh --puerto 8443
#
# Por qué HTTPS: los navegadores solo dejan usar el MICRÓFONO en contextos
# seguros (https:// o localhost). Si abres la app en http://192.168.x.x desde
# el móvil, la práctica de pronunciación está bloqueada; con esto se activa.
# ============================================================================
set -e

# Carpeta donde está este script (la raíz de la app)
CARPETA="$(cd "$(dirname "$0")" && pwd)"

if command -v python3 >/dev/null 2>&1; then
  PY=python3
elif command -v python >/dev/null 2>&1; then
  PY=python
else
  echo "No encuentro Python3. Instálalo con:"
  echo "  Debian/Ubuntu:  sudo apt install python3"
  echo "  Fedora:         sudo dnf install python3"
  echo "  macOS:          brew install python3"
  exit 1
fi

exec "$PY" "$CARPETA/servidor-https.py" "$@"

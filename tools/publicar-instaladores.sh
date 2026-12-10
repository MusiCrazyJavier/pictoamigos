#!/usr/bin/env bash
# ============================================================================
# SECCIÓN: PUBLICAR-INSTALADORES  (tools/publicar-instaladores.sh)
# ---------------------------------------------------------------------------
# Qué hace: renombra los instaladores DENTRO del release de GitHub para que
#   1) se vea de un vistazo de qué sistema es cada uno (evita que alguien
#      de Windows descargue el .rpm), y
#   2) salgan ORDENADOS: primero Windows, después Android y al final el resto.
#
# ¿Por qué hace falta? GitHub lista los assets ORDENADOS POR NOMBRE. Sin más,
# el orden alfabético pondría Android antes que Android... digamos, antes que
# Windows (A < W). Por eso cada nombre empieza por un número de orden:
#
#   1-PictoAmigos-<v>-Windows.exe      ← primero
#   2-PictoAmigos-<v>-Windows.msi
#   3-PictoAmigos-<v>-Android.apk
#   4-PictoAmigos-<v>-Linux.AppImage
#   5-PictoAmigos-<v>-Linux.deb
#   6-PictoAmigos-<v>-Linux.rpm
#   7-PictoAmigos-<v>-macOS.dmg
#   8-PictoAmigos-<v>.tar.gz          ← al final (contiene la app .app de macOS)
#
# Uso:
#   bash tools/publicar-instaladores.sh            # sube y borra los viejos
#   bash tools/publicar-instaladores.sh --probar   # solo pinta qué haría
#
# Requiere: GH_TOKEN con permisos de escritura (lo pone la CI).
# ============================================================================
set -uo pipefail

PROBAR=0
[ "${1:-}" = "--probar" ] && PROBAR=1

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"

VER="$(node -p "require('./src-tauri/tauri.conf.json').version")"
TAG="v-app-v${VER}"
REPO="${GITHUB_REPOSITORY:-MusiCrazyJavier/pictoamigos}"
BASE="PictoAmigos-${VER}"
BUNDLE="src-tauri/target/release/bundle"
APKS="src-tauri/gen/android/app/build/outputs/apk"

echo "versión: $VER"
echo "etiqueta: $TAG"
echo "repositorio: $REPO"
[ "$PROBAR" = 1 ] && echo "(modo prueba: no se sube nada)"
echo

# Nombre nuevo según la extensión (el número es el ORDEN en el release)
nuevo_nombre() {
  case "$1" in
    *.exe)      echo "1-${BASE}-Windows.exe" ;;
    *.msi)      echo "2-${BASE}-Windows.msi" ;;
    *.apk)      echo "3-${BASE}-Android.apk" ;;
    *.AppImage) echo "4-${BASE}-Linux.AppImage" ;;
    *.deb)      echo "5-${BASE}-Linux.deb" ;;
    *.rpm)      echo "6-${BASE}-Linux.rpm" ;;
    *.dmg)      echo "7-${BASE}-macOS.dmg" ;;
    *.tar.gz)   echo "8-${BASE}.tar.gz" ;;
    *)          return 1 ;;
  esac
}

# Busca SOLO los instaladores de ESTA versión, en las carpetas exactas.
# Ojo: sin el filtro por versión se cogen también los de versiones antiguas
# (siguen en bundle/deb, bundle/rpm…) y los control.tar.gz/data.tar.gz de
# dentro de los .deb. El modo prueba lo delató.
shopt -s nullglob
CANDIDATOS=(
  "$BUNDLE"/appimage/*.AppImage
  "$BUNDLE"/deb/*.deb
  "$BUNDLE"/rpm/*.rpm
  "$BUNDLE"/nsis/*.exe
  "$BUNDLE"/msi/*.msi
  "$BUNDLE"/dmg/*.dmg
  "$BUNDLE"/macos/*.tar.gz
  "$APKS"/*/*.apk "$APKS"/*/*/*.apk "$APKS"/*/*/*/*.apk
)
shopt -u nullglob

FICHEROS=()
for f in "${CANDIDATOS[@]}"; do
  [ -f "$f" ] || continue
  nombre="$(basename "$f")"
  # Si el nombre lleva número de versión, tiene que ser LA NUESTRA
  if printf '%s' "$nombre" | grep -qE '[0-9]+\.[0-9]+\.[0-9]+'; then
    if ! printf '%s' "$nombre" | grep -qF "$VER"; then
      echo "  (omitido, versión antigua): $nombre"
      continue
    fi
  fi
  FICHEROS+=("$f")
done

if [ "${#FICHEROS[@]}" -eq 0 ]; then
  echo "No hay instaladores compilados en esta máquina: nada que hacer."
  exit 0
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

for f in "${FICHEROS[@]}"; do
  viejo="$(basename "$f")"
  nuevo="$(nuevo_nombre "$viejo")" || { echo "  (omitido: $viejo)"; continue; }

  if [ "$viejo" = "$nuevo" ]; then
    echo "  = $viejo  (ya tiene el nombre correcto)"
    continue
  fi

  echo "  $viejo"
  echo "    -> $nuevo"

  if [ "$PROBAR" = 1 ]; then continue; fi

  # Se copia con el nombre nuevo (el original se borra del release, no del disco)
  cp "$f" "$TMP/$nuevo" || { echo "    ! no se pudo copiar"; continue; }
  if gh release upload "$TAG" "$TMP/$nuevo" --repo "$REPO" --clobber 2>&1 | sed 's/^/    /'; then
    gh release delete-asset "$TAG" "$viejo" --repo "$REPO" --yes >/dev/null 2>&1 \
      && echo "    subido; eliminado el nombre antiguo" \
      || echo "    subido (el nombre antiguo queda: bórralo a mano)"
  else
    echo "    ! fallo al subir $nuevo"
  fi
done

# Limpieza: en el release solo deben quedar los assets con el nombre nuevo.
# Arrastran restos de ejecuciones antiguas (p. ej. PictoAmigos_0.2.2_arm64.apk
# o PictoAmigos_aarch64.app.tar.gz) porque el borrado anterior falló en silencio.
if [ "$PROBAR" != 1 ]; then
  echo
  echo "Limpiando assets con nombre antiguo…"
  gh release view "$TAG" --repo "$REPO" --json assets --jq '.assets[].name' 2>/dev/null \
    | while IFS= read -r nombre; do
        [ -z "$nombre" ] && continue
        case "$nombre" in
          [1-8]-*) : ;;                      # tiene el nombre nuevo: se queda
          *) echo "  - $nombre (borrando)"
             gh release delete-asset "$TAG" "$nombre" --repo "$REPO" --yes >/dev/null 2>&1 \
               || echo "      ! no se pudo borrar" ;;
        esac
      done
fi

echo
echo "Hecho. Los assets del release quedan ordenados por número."

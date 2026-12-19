#!/usr/bin/env bash
# ============================================================================
# SECCIÓN: CI-MEDIDA (tools/medir-ci.sh) — cuánto consume la CI de GitHub y
# cuánto pesa el repo. Para no pasarnos de los límites (ver AGENTS.md →
# «Límites de GitHub»).
#
# Uso:
#   bash tools/medir-ci.sh                      # el repo por defecto
#   bash tools/medir-ci.sh otro/otro-repo
# Requiere: gh autenticado.
# ============================================================================
set -uo pipefail

REPO="${1:-MusiCrazyJavier/pictoamigos}"

echo "── Límites que aplican a ESTE repo (público) ──"
echo "  · Actions ........ gratis e ilimitado (los repos públicos no pagan minutos)"
echo "  · Concurrentes ... 20 trabajos (5 macOS) por plan Free"
echo "  · Duración ....... 6 h por job · 35 días por run"
echo "  · Artefactos ..... 500 MB en plan Free → por eso la retención es de 3 días"
echo "  · Assets release . SIN límite total (2 GiB por fichero, 1000 por release)"
echo "  · API (token) .... 1.000 peticiones por hora"
echo

echo "── Runs por día (últimos 100) ──"
gh run list --repo "$REPO" -L100 --json createdAt \
  --jq 'map(.createdAt[0:10]) | group_by(.) | map({d: .[0], n: length}) | sort_by(.d) | .[] | "  \(.d): \(.n) runs"' \
  2>/dev/null || echo "  (no se pudo leer)"
echo

echo "── Artefactos vivos (aquí es donde apretamos) ──"
# La API devuelve100 por página: se recorren todas y se suman (con
# --paginate el jq salía una línea por página y el total no cuadraba).
for pagina in 1 2 3 4 5; do
  gh api "repos/$REPO/actions/artifacts?per_page=100&page=$pagina" \
    --jq '.artifacts[] | select(.expired == false) | "\(.size_in_bytes) \(.created_at)"' \
    2>/dev/null
done | python3 -c '
import sys
filas = [l.split() for l in sys.stdin if l.strip()]
if not filas:
    print("  (sin artefactos vivos)")
else:
    gb = sum(int(f[0]) for f in filas) / 1073741824
    print(f"  {len(filas)} vivos · {gb:.2f} GB de 0,5 GB (plan Free)")
    print("  más antiguos: " + min(f[1] for f in filas))
'
echo

echo "── Releases y sus instaladores ──"
gh api "repos/$REPO/releases?per_page=100" --jq '
  length as $n |
  ([.[].assets[].size] | add // 0) as $b |
  "  \($n) releases · \($b / 1073741824 * 100 | floor / 100) GB de instaladores (sin límite)"' \
  2>/dev/null || echo "  (no se pudo leer)"
echo

echo "── Últimos runs ──"
gh run list --repo "$REPO" -L5 --json status,conclusion,name,createdAt \
  --jq '.[] | "  \(.status)/\(.conclusion // "-") · \(.name) · \(.createdAt[0:16])"' \
  2>/dev/null || echo "  (no se pudo leer)"

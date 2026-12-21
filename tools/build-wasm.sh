#!/usr/bin/env bash
# ============================================================================
# SECCIÓN: BUILD-WASM (tools/build-wasm.sh)
# Compila picto-logica para el navegador: crate wasm/ → js/wasm/
#   js/wasm/picto_logica.js       (pegamento wasm-bindgen)
#   js/wasm/picto_logica_bg.wasm  (la lógica + los datos)
# Requisitos: rustup target add wasm32-unknown-unknown · wasm-bindgen-cli
#             (la versión debe COINCIDIR exactamente con wasm-bindgen del crate)
# Uso: bash tools/build-wasm.sh
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ cargo build --release --target wasm32-unknown-unknown (crate wasm/)"
cargo build --release --target wasm32-unknown-unknown --manifest-path wasm/Cargo.toml

echo "→ wasm-bindgen → js/wasm/"
mkdir -p js/wasm
wasm-bindgen --target web --no-typescript --out-dir js/wasm --out-name picto_logica \
  wasm/target/wasm32-unknown-unknown/release/picto_wasm.wasm

ls -la js/wasm/ | awk 'NR>1 {printf "  %s: %.0f KB\n", $9, $5/1024}'

# ============================================================================
# HUELLA DE LAS FUENTES (js/wasm/origen.sha256)
# ----------------------------------------------------------------------------
# El .wasm NO es byte-idéntico entre máquinas: la CI de GitHub y esta máquina
# dan 28 bytes de diferencia con el MISMO rustc (1.100.1) y las mismas
# dependencias. Así que la CI NO compara bytes, compara ESTA huella, que se
# calcula sobre todo lo que entra en el build. Si alguien cambia Rust y no
# regenera el wasm, la huella no cuadra y el job `logica` falla.
# (Los tests de logica/ no entran: no se compilan dentro de la librería.)
# ============================================================================
# LC_ALL=C es OBLIGATORIO: sin él, `sort` usa la colación del sistema y
# «datos.rs» vs «datos/datos.json» cambian de orden entre mi máquina y el
# runner de GitHub → el mismo contenido daba un hash DISTINTO (la CI
# calculaba dfef270f… y aquí c71c0ea4…). Con C se compara byte a byte.
HUELLA="$( {
    find logica/src wasm/src -type f | LC_ALL=C sort | xargs cat
    cat wasm/Cargo.toml wasm/Cargo.lock rust-toolchain.toml
  } | sha256sum | cut -d' ' -f1 )"
echo "$HUELLA" > js/wasm/origen.sha256
echo "  huella de fuentes: ${HUELLA:0:16}…"

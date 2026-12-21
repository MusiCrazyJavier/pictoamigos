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

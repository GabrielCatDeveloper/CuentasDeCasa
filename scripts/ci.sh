#!/usr/bin/env bash
# La CI de la fase F1. Todo en orden: si algo falla, para.
set -euo pipefail

cd "$(dirname "$0")/.."

# El sistema (las bibliotecas de la GUI y las fuentes) puede estar en un
# sysroot aparte del de la imagen: si está, se añade a la búsqueda de
# `pkg-config`, a la de las bibliotecas y a la de las fuentes. En la imagen de
# Docker no hace falta nada de esto.
if [ -d /work/.deps/usr/lib/x86_64-linux-gnu ]; then
  export PKG_CONFIG_PATH="/work/.deps/usr/lib/x86_64-linux-gnu/pkgconfig:/work/.deps/usr/share/pkgconfig:/work/sysroot/usr/lib/x86_64-linux-gnu/pkgconfig${PKG_CONFIG_PATH:+:$PKG_CONFIG_PATH}"
  export LIBRARY_PATH="/work/.deps/usr/lib/x86_64-linux-gnu:/work/sysroot/usr/lib/x86_64-linux-gnu${LIBRARY_PATH:+:$LIBRARY_PATH}"
  export LD_LIBRARY_PATH="/work/.deps/usr/lib/x86_64-linux-gnu:/work/sysroot/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  export FONTCONFIG_PATH="/work/.deps/etc/fonts${FONTCONFIG_PATH:+:$FONTCONFIG_PATH}"
  export XDG_DATA_HOME="/work/.deps/usr/share${XDG_DATA_HOME:+:$XDG_DATA_HOME}"
fi

echo "== Los tipos y el lint del Rust =="
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings

echo "== Las pruebas del backend =="
cargo test --workspace

echo "== El grafo de dependencias =="
cargo test -p cdc-store --test grafo_test

echo "== La migración =="
cargo test -p cdc-store --test migracion_test

echo "== Los tipos de la interfaz =="
npm --prefix ui install --no-audit --no-fund
npm --prefix ui run check

echo "== Los recorridos de extremo a extremo =="
npm --prefix ui run e2e

echo "Todo en verde."

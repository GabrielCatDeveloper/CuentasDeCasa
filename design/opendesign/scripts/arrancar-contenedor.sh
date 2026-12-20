#!/bin/sh
# Arranque del contenedor de OpenDesign.
#
# El contenedor comparte la red del host (`network_mode: host`), pero Docker
# escribe su `/etc/resolv.conf` al crearlo **filtrando los nameservers
# 127.x** del host (los de systemd-resolved). Si el host usa 127.0.0.53, el
# contenedor se queda sin DNS y el agente no puede ni hablar con el proveedor
# ("Can't reach opencode.ai. Check the network connection").
#
# La solución: copiar los nameservers del host (montados en /host-resolv.conf)
# al arranque. Se copia en caliente, así que sigue al host aunque este cambie.
set -e

if [ -f /host-resolv.conf ]; then
  if grep -E '^nameserver' /host-resolv.conf > /etc/resolv.conf 2>/dev/null; then
    grep -E '^search|^options' /host-resolv.conf >> /etc/resolv.conf 2>/dev/null || true
    echo "arranque: DNS del host copiado ($(grep -c '^nameserver' /etc/resolv.conf) nameservers)"
  fi
fi

cd /app
exec node apps/daemon/dist/cli.js --no-open

#!/bin/bash
# Jalankan Website Kelas
# Deteksi node otomatis (WSL interop / native)
cd "$(dirname "$0")"

if command -v node >/dev/null 2>&1; then
  NODE="node"
elif [ -x "/mnt/c/Program Files/nodejs/node.exe" ]; then
  NODE="/mnt/c/Program Files/nodejs/node.exe"
else
  echo "Node.js tidak ditemukan. Install Node.js terlebih dahulu."
  exit 1
fi

exec "$NODE" server.js

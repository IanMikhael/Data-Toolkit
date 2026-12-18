#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +"%Y%m%d_%H%M%S")
OUT_DIR="$HOME/data-toolkit/backups"
mkdir -p "$OUT_DIR"
tar -czf - -C "$HOME/data-toolkit/backend" data logs 2>/dev/null \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -out "$OUT_DIR/backup_${STAMP}.tar.gz.enc"
echo "Backup terenkripsi tersimpan di: $OUT_DIR/backup_${STAMP}.tar.gz.enc"

#!/usr/bin/env bash
# Backup local da BD (INF-010): dump SQL datado em backups/ (gitignored).
# Uso: ./scripts/backup-db.sh   |   Restore: ./scripts/backup-db.sh --restore backups/chula-AAAA-MM-DD-HHMM.sql
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTAINER="${CHULA_DB_CONTAINER:-chula-db}"
mkdir -p "$ROOT/backups"

if [[ "${1:-}" == "--restore" ]]; then
  FILE="${2:?Indique o ficheiro de backup para restaurar}"
  echo "A restaurar $FILE para a BD do contentor $CONTAINER (apaga dados atuais)…"
  docker exec -i "$CONTAINER" psql -U chula -d chula < "$FILE"
  echo "Restore concluído."
  exit 0
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$ROOT/backups/chula-$STAMP.sql"
docker exec "$CONTAINER" pg_dump -U chula -d chula --clean --if-exists > "$OUT"
echo "Backup criado: $OUT ($(wc -c < "$OUT" | tr -d ' ') bytes)"

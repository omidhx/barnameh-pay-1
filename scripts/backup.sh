#!/usr/bin/env bash
# barnameh-pay — database backup (deploy/backup runbooks).
# Financial tables snapshot BEFORE migrations (database rule); daily full + WAL via
# infra setup is documented in docs/runbooks/backup-restore.md.
set -euo pipefail

# Usage: ./scripts/backup.sh [output_dir]
OUT_DIR="${1:-backups}"
mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$OUT_DIR/barnameh_pay_${STAMP}.dump"

: "${DATABASE_URL:?DATABASE_URL must be set}"

pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges --file "$OUT_FILE"

echo "Backup written: $OUT_FILE"
# Verify the dump is restorable-listed (cheap integrity check, not a full restore):
pg_restore --list "$OUT_FILE" > /dev/null && echo "Backup listed OK (pg_restore --list)."
echo "Reminder (runbook): a backup is only 'proven' after a restore + verify checklist."

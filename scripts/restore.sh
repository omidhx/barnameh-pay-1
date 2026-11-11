#!/usr/bin/env bash
# barnameh-pay — restore + verify checklist (backup-restore runbook).
# Restore target MUST be an empty database; runbook's verify checklist below.
set -euo pipefail

DUMP_FILE="${1:?Usage: ./scripts/restore.sh <dump-file>}"
TARGET_URL="${2:?Usage: ./scripts/restore.sh <dump-file> <target-database-url>}"

pg_restore --clean --if-exists --no-owner --no-privileges --dbname "$TARGET_URL" "$DUMP_FILE"

echo "Restore finished. Now run the verify checklist (runbook backup-restore):"
echo "  1. waybill count matches snapshot"
echo "  2. latest payment row present and consistent"
echo "  3. sample PDF download succeeds through the guarded endpoint"
echo "  4. result recorded in audit_logs (RESTORE_VERIFIED)"

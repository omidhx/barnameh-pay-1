// audit_logs recorder — append-only with per-organization hash chain
// (data-model §3, invariants: row_hash/prev_hash). Must be called INSIDE the
// same transaction as the state change it describes (overview request path).
// Concurrency: a per-org transaction-level advisory lock serializes chain tips
// so two parallel inserts never fork the chain.

import { Prisma, type PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";

export type AuditTransaction = Prisma.TransactionClient | PrismaClient;

export interface AuditEntry {
  organizationId: number | null;
  actorType: "USER" | "DRIVER" | "SYSTEM";
  actorId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
  correlationId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

/** Deterministic JSON (sorted keys) so hashes are reproducible. */
export function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return JSON.stringify(value) ?? "";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

function computeRowHash(input: {
  orgKey: number;
  action: string;
  entityType: string;
  entityId: string;
  before: string;
  after: string;
  metadata: string;
  createdAt: Date;
  prevHash: string;
}): string {
  const payload = [
    input.orgKey,
    input.action,
    input.entityType,
    input.entityId,
    input.before,
    input.after,
    input.metadata,
    input.createdAt.toISOString(),
    input.prevHash,
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

/**
 * Appends one audit row inside the caller's transaction.
 * IMPORTANT: use the SAME transaction client as the state-changing write.
 */
export async function recordAudit(tx: AuditTransaction, entry: AuditEntry): Promise<void> {
  const orgKey = entry.organizationId ?? 0;

  // Serialize chain-tip reads per organization (cheap row-level lock on a fixed key).
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('audit_chain:' || ${orgKey}::text))`);

  const prev = await tx.audit_logs.findFirst({
    where: { organizationId: entry.organizationId },
    orderBy: { id: "desc" },
    select: { rowHash: true },
  });

  const createdAt = new Date();
  const hashInput = {
    orgKey,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId != null ? String(entry.entityId) : "",
    before: stableStringify(entry.before),
    after: stableStringify(entry.after),
    metadata: stableStringify(entry.metadata),
    createdAt,
    prevHash: prev?.rowHash ?? "",
  };

  await tx.audit_logs.create({
    data: {
      organizationId: entry.organizationId,
      actorType: entry.actorType,
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId != null ? String(entry.entityId) : null,
      beforeJson: entry.before === undefined ? Prisma.JsonNull : (entry.before as Prisma.InputJsonValue),
      afterJson: entry.after === undefined ? Prisma.JsonNull : (entry.after as Prisma.InputJsonValue),
      metadataJson:
        entry.metadata === undefined ? Prisma.JsonNull : (entry.metadata as Prisma.InputJsonValue),
      correlationId: entry.correlationId ?? null,
      prevHash: hashInput.prevHash || null,
      rowHash: computeRowHash(hashInput),
      ipAddress: entry.ip ?? null,
      userAgent: entry.userAgent ?? null,
      createdAt,
    },
  });
}

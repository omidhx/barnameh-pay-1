// Minimal public health endpoint for container/orchestration healthchecks
// (docker-compose + nginx). Deliberately leaks NOTHING (no db creds, no data):
// a `SELECT 1` proves the app process and DB connectivity are alive.
// The rich TECH_ADMIN health panel (queue depth, backups, disk — api-contracts)
// is a separate page with JIT access, not this endpoint.

import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, service: "barnameh-pay", db: "up" });
  } catch {
    return Response.json({ ok: false, service: "barnameh-pay", db: "down" }, { status: 503 });
  }
}

// Panel sessions — DB-backed per master spec 10.5: immediate revocation,
// 30 min inactivity + 12 h absolute. The token is random 256-bit; only its
// HMAC-SHA256 is stored (threat model release minimum 15.5) — never the raw token.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import type { Permission } from "@/lib/permissions/catalog";
import { getEffectivePermissions } from "@/lib/permissions/check";

export const PANEL_SESSION_COOKIE = "panel_session";

const IDLE_MINUTES = Number(process.env.PANEL_SESSION_IDLE_MINUTES ?? 30);
const ABSOLUTE_HOURS = Number(process.env.PANEL_SESSION_ABSOLUTE_HOURS ?? 12);

function hmacKey(): string {
  const key = process.env.PANEL_SESSION_HMAC_KEY;
  if (!key || key.length < 32) {
    // Present in every real environment via .env (see .env.example); dev fallback keeps
    // local runs working but is never acceptable in staging/production.
    if (process.env.NODE_ENV === "production") {
      throw new Error("PANEL_SESSION_HMAC_KEY must be set (32+ chars) in production");
    }
    return "dev-only-panel-session-hmac-key-change-me-please";
  }
  return key;
}

export function hashSessionToken(token: string): string {
  return createHmac("sha256", hmacKey()).update(token).digest("hex");
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export interface CreatedSession {
  token: string;
  expiresAt: Date;
}

export async function createPanelSession(
  userId: number,
  meta: { ip?: string; userAgent?: string },
): Promise<CreatedSession> {
  const token = generateSessionToken();
  const now = new Date();
  const idleExpiresAt = new Date(now.getTime() + IDLE_MINUTES * 60_000);
  const absoluteExpiresAt = new Date(now.getTime() + ABSOLUTE_HOURS * 3_600_000);

  await prisma.user_sessions.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      ipAddress: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      lastSeenAt: now,
      idleExpiresAt,
      absoluteExpiresAt,
    },
  });

  return { token, expiresAt: absoluteExpiresAt };
}

export interface PanelUserContext {
  sessionId: number;
  user: {
    id: number;
    organizationId: number;
    fullName: string;
    mobile: string;
    role: "OWNER" | "MANAGER" | "SUPERVISOR" | "OPERATOR" | "TECH_ADMIN";
    status: "ACTIVE" | "DISABLED";
  };
  permissions: Permission[];
}

/**
 * Validates the current panel session (cookie) and returns the user context.
 * Sliding inactivity window: every successful validation extends the idle expiry.
 * Returns null when absent/expired/revoked — callers decide the response.
 */
export async function resolvePanelSession(
  token: string | undefined,
): Promise<PanelUserContext | null> {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);

  const session = await prisma.user_sessions.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!session || session.revokedAt) return null;

  const now = new Date();
  if (session.absoluteExpiresAt <= now || session.idleExpiresAt <= now) return null;
  if (session.user.status !== "ACTIVE") return null;

  await prisma.user_sessions.update({
    where: { id: session.id },
    data: {
      lastSeenAt: now,
      idleExpiresAt: new Date(now.getTime() + IDLE_MINUTES * 60_000),
    },
  });

  const grants = await prisma.user_permissions.findMany({
    where: { userId: session.user.id },
    select: { permission: true },
  });

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      organizationId: session.user.organizationId,
      fullName: session.user.fullName,
      mobile: session.user.mobile,
      role: session.user.role,
      status: session.user.status,
    },
    permissions: getEffectivePermissions(session.user.role, grants.map((g) => g.permission)),
  };
}

/** Reads the cookie from the request scope and resolves the session. */
export async function getCurrentPanelUser(): Promise<PanelUserContext | null> {
  const store = await cookies();
  return resolvePanelSession(store.get(PANEL_SESSION_COOKIE)?.value);
}

export async function revokePanelSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.user_sessions.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllPanelSessions(userId: number): Promise<void> {
  await prisma.user_sessions.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function setSessionCookie(token: string, absoluteExpiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set({
    name: PANEL_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: absoluteExpiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({
    name: PANEL_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

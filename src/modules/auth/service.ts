// Panel authentication service — the ONLY place login/logout business rules live
// (overview.md request path: Route Handler → service layer).
// Public failure message is always generic (threat model 10.5): «شماره یا رمز اشتباه است».
// Temporary account lock: 5 consecutive failures → 15 min (threat model, OTP-style lock).

import { prisma } from "@/lib/db/client";
import { normalizeMobile } from "@/lib/normalize/phone";
import { normalizeDigits } from "@/lib/normalize/digits";
import { verifyPassword } from "@/lib/auth/password";
import { createPanelSession, type CreatedSession } from "@/lib/auth/session";
import { getEffectivePermissions, type PanelRole, type Permission } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit/recorder";
import type { ErrorCode } from "@/lib/errors/catalog";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export interface LoginMeta {
  ip?: string;
  userAgent?: string;
  correlationId?: string;
}

export type LoginFailure = { code: ErrorCode };

export type LoginSuccess = {
  user: {
    id: number;
    organizationId: number;
    fullName: string;
    role: PanelRole;
  };
  permissions: Permission[];
  session: CreatedSession;
};

export async function login(
  rawMobile: string,
  password: string,
  meta: LoginMeta,
): Promise<LoginSuccess | LoginFailure> {
  const normalized = normalizeMobile(normalizeDigits(rawMobile));
  if (!normalized.ok) {
    return { code: "AUTH_INVALID_CREDENTIALS" };
  }

  const user = await prisma.users.findFirst({
    where: { mobile: normalized.mobile, status: "ACTIVE", organization: { status: "ACTIVE" } },
    include: { organization: true },
  });

  // Same generic failure for: unknown mobile, disabled user, locked account, wrong password.
  if (!user) {
    return { code: "AUTH_INVALID_CREDENTIALS" };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    // Deliberately NOT distinguishable from a wrong password in the response (10.5).
    return { code: "AUTH_INVALID_CREDENTIALS" };
  }

  const verification = await verifyPassword(user.passwordHash, password);
  if (!verification.valid) {
    const failedLoginAttempts = user.failedLoginAttempts + 1;
    const shouldLock = failedLoginAttempts >= MAX_FAILED_ATTEMPTS;
    await prisma.users.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : failedLoginAttempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : user.lockedUntil,
      },
    });
    await recordAudit(prisma, {
      organizationId: user.organizationId,
      actorType: "USER",
      actorId: user.id,
      action: shouldLock ? "LOGIN_LOCKED" : "LOGIN_FAILED",
      entityType: "user",
      entityId: user.id,
      metadata: { attempt: failedLoginAttempts },
      correlationId: meta.correlationId ?? null,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    });
    return { code: "AUTH_INVALID_CREDENTIALS" };
  }

  const now = new Date();
  const session = await createPanelSession(user.id, meta);

  const permissions = await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { id: user.id },
      data: { lastLoginAt: now, failedLoginAttempts: 0, lockedUntil: null },
    });

    const grants = await tx.user_permissions.findMany({
      where: { userId: user.id },
      select: { permission: true },
    });

    await recordAudit(tx, {
      organizationId: user.organizationId,
      actorType: "USER",
      actorId: user.id,
      action: "LOGIN_SUCCEEDED",
      entityType: "user",
      entityId: user.id,
      correlationId: meta.correlationId ?? null,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    });

    return getEffectivePermissions(user.role, grants.map((g) => g.permission));
  });

  return {
    user: {
      id: user.id,
      organizationId: user.organizationId,
      fullName: user.fullName,
      role: user.role,
    },
    permissions,
    session,
  };
}

export async function logout(
  sessionToken: string | undefined,
  meta: { userId?: number; organizationId?: number; ip?: string; userAgent?: string },
): Promise<void> {
  if (!sessionToken) return;
  const { revokePanelSession } = await import("@/lib/auth/session");
  await revokePanelSession(sessionToken);
  if (meta.userId && meta.organizationId) {
    await recordAudit(prisma, {
      organizationId: meta.organizationId,
      actorType: "USER",
      actorId: meta.userId,
      action: "LOGOUT",
      entityType: "user",
      entityId: meta.userId,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    });
  }
}

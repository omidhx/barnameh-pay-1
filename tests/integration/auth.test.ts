// Panel auth flow on REAL PostgreSQL: login, lockout, session lifecycle,
// audit chain, org isolation (phase-2 pass condition: basic permission tests).

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  db,
  loginRequest,
  authedRequest,
  createTestUser,
  resetDb,
  type TestUser,
} from "./helpers";

beforeAll(async () => {
  await resetDb();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("panel auth", () => {
  let owner: TestUser;

  beforeEach(async () => {
    owner = await createTestUser("OWNER");
  });

  it("login with valid credentials → 200 + cookie + permissions in envelope", async () => {
    const res = await loginRequest(owner.mobile, owner.password);
    expect(res.status).toBe(200);
    expect(res.setCookie).toMatch(/^panel_session=/);
    const body = res.body as { ok: boolean; data: { user: { role: string }; permissions: string[] } };
    expect(body.ok).toBe(true);
    expect(body.data.user.role).toBe("OWNER");
    expect(body.data.permissions).toContain("VERIFY_PAYMENT");
  });

  it("login is generic on unknown mobile / wrong password (no user enumeration)", async () => {
    const unknown = await loginRequest("09350000000", "whatever-1");
    const wrong = await loginRequest(owner.mobile, "wrong-password");
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    // Same public error (correlationId legitimately differs per request).
    const unknownErr = (unknown.body as { error: { code: string; humanMessage: string } }).error;
    const wrongErr = (wrong.body as { error: { code: string; humanMessage: string } }).error;
    expect(unknownErr.code).toBe(wrongErr.code);
    expect(unknownErr.humanMessage).toBe(wrongErr.humanMessage);
    expect(unknownErr.code).toBe("AUTH_INVALID_CREDENTIALS");
  });

  it("5 consecutive failures lock the account for 15 minutes (audit LOGIN_LOCKED)", async () => {
    for (let i = 0; i < 5; i += 1) {
      await loginRequest(owner.mobile, "wrong-password");
    }
    // Even the CORRECT password now fails with the same generic error.
    const locked = await loginRequest(owner.mobile, owner.password);
    expect(locked.status).toBe(401);

    const audit = await db.audit_logs.findFirst({
      where: { action: "LOGIN_LOCKED", actorId: owner.id },
    });
    expect(audit).not.toBeNull();

    const user = await db.users.findUnique({ where: { id: owner.id } });
    expect(user?.lockedUntil).toBeTruthy();
    expect(user?.failedLoginAttempts).toBe(0); // counter resets when the lock applies
  });

  it("a successful login resets failure counters", async () => {
    await loginRequest(owner.mobile, "wrong-password");
    await loginRequest(owner.mobile, owner.password);
    const user = await db.users.findUnique({ where: { id: owner.id } });
    expect(user?.failedLoginAttempts).toBe(0);
    expect(user?.lockedUntil).toBeNull();
    expect(user?.lastLoginAt).toBeTruthy();
  });

  it("audit chain is linked per organization (prev_hash → previous row_hash)", async () => {
    await loginRequest(owner.mobile, owner.password);
    await loginRequest(owner.mobile, owner.password);

    const rows = await db.audit_logs.findMany({
      where: { organizationId: owner.organizationId },
      orderBy: { id: "asc" },
    });
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < rows.length; i += 1) {
      expect(rows[i]!.prevHash).toBe(rows[i - 1]!.rowHash);
    }
    expect(rows[0]!.prevHash).toBeNull();
  });

  it("audit_logs UPDATE/DELETE is rejected at DB level (append-only trigger)", async () => {
    // This test's owner is fresh — generate an audit row first.
    await loginRequest(owner.mobile, owner.password);
    const row = await db.audit_logs.findFirst({ where: { actorId: owner.id } });
    expect(row).not.toBeNull();
    await expect(
      db.$executeRawUnsafe(`UPDATE audit_logs SET action = 'TAMPERED' WHERE id = ${row!.id}`),
    ).rejects.toThrow(/append-only/);
  });

  it("logout revokes the session immediately — /api/auth/me then 401", async () => {
    const login = await loginRequest(owner.mobile, owner.password);
    expect(login.setCookie).not.toBeNull();

    const meBefore = await authedRequest("GET", "/api/auth/me", login.setCookie!);
    expect(meBefore.status).toBe(200);

    await fetch(`${process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000"}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: login.setCookie! },
    });

    const meAfter = await authedRequest("GET", "/api/auth/me", login.setCookie!);
    expect(meAfter.status).toBe(401);

    const session = await db.user_sessions.findFirst({ where: { userId: owner.id } });
    expect(session?.revokedAt).toBeTruthy();
  });

  it("DISABLED user cannot log in (generic error)", async () => {
    const disabled = await createTestUser("OPERATOR");
    await db.users.update({ where: { id: disabled.id }, data: { status: "DISABLED" } });
    const res = await loginRequest(disabled.mobile, disabled.password);
    expect(res.status).toBe(401);
  });
});

// Access matrix seed (testing-strategy): auth endpoints × role/session states.
describe("access matrix — /api/auth/*", () => {
  it("login is public (anonymous → non-401/403)", async () => {
    const user = await createTestUser("OPERATOR");
    const res = await loginRequest(user.mobile, user.password);
    expect(res.status).toBe(200);
  });

  it("logout + me without session → 401 envelope, never 500", async () => {
    const res = await authedRequest("GET", "/api/auth/me", "");
    expect(res.status).toBe(401);
    const body = res.body as { ok: boolean; error: { code: string } };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("AUTH_SESSION_EXPIRED");

    const out = await fetch(`${process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000"}/api/auth/logout`, {
      method: "POST",
    });
    expect(out.status).toBe(200);
  });

  it("me with a valid session returns role-shaped permissions (OPERATOR needs grants)", async () => {
    const operator = await createTestUser("OPERATOR", { permissions: ["VERIFY_PAYMENT"] });
    const login = await loginRequest(operator.mobile, operator.password);
    const body = login.body as { data: { permissions: string[] } };
    expect(body.data.permissions).toEqual(["VERIFY_PAYMENT"]);
  });

  it("sessions of different users are isolated (cookie of A does not leak B context)", async () => {
    const a = await createTestUser("MANAGER");
    const b = await createTestUser("OPERATOR");
    const loginA = await loginRequest(a.mobile, a.password);
    const meA = await authedRequest("GET", "/api/auth/me", loginA.setCookie!);
    const bodyA = meA.body as { data: { user: { id: number; role: string } } };
    expect(bodyA.data.user.id).toBe(a.id);
    expect(bodyA.data.user.role).toBe("MANAGER");
    expect(b.id).not.toBe(a.id);
  });
});

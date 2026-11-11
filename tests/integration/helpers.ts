// Integration test harness — REAL PostgreSQL (tests/AGENTS.md: never SQLite/mocks).
// Uses TEST_DATABASE_URL (CI service container / local docker test database).
// Data is wiped per test file via truncate — fixtures are synthetic only.

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "@/lib/auth/password";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "";

if (!TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL (or DATABASE_URL) is required for integration tests");
}

export const db = new PrismaClient({
  datasources: { db: { url: TEST_DATABASE_URL } },
});

/** Deterministic mobile counter so every test gets its own user. */
let mobileCounter = 0;

export interface TestUser {
  id: number;
  organizationId: number;
  mobile: string;
  password: string;
  role: "OWNER" | "MANAGER" | "SUPERVISOR" | "OPERATOR" | "TECH_ADMIN";
}

export async function createTestUser(
  role: TestUser["role"],
  options: { permissions?: string[]; password?: string } = {},
): Promise<TestUser> {
  mobileCounter += 1;
  // 11-digit valid mobile (0912 + 7 digits) so it passes normalizeMobile everywhere.
  const mobile = `0912${String(mobileCounter).padStart(7, "0")}`;
  const password = options.password ?? "Correct-Horse-1";
  const org = await db.organizations.upsert({
    where: { slug: "test-org" },
    update: {},
    create: { name: "شرکت تست", slug: "test-org" },
  });
  const user = await db.users.create({
    data: {
      organizationId: org.id,
      fullName: `کاربر تست ${role}`,
      mobile,
      passwordHash: await hashPassword(password),
      role,
    },
  });
  if (options.permissions?.length) {
    await db.user_permissions.createMany({
      data: options.permissions.map((permission) => ({
        userId: user.id,
        permission: permission as never,
        grantedBy: user.id,
      })),
    });
  }
  return { id: user.id, organizationId: org.id, mobile, password, role };
}

export async function resetDb(): Promise<void> {
  await db.$executeRawUnsafe(`
    TRUNCATE audit_logs, user_sessions, user_permissions, users,
             organization_settings, organizations CASCADE;
  `);
}

export async function loginRequest(
  mobile: string,
  password: string,
): Promise<{ status: number; body: unknown; setCookie: string | null }> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mobile, password }),
  });
  const body = await res.json();
  const raw = res.headers.get("set-cookie");
  const setCookie = raw?.split(";")[0] ?? null;
  return { status: res.status, body, setCookie };
}

export const BASE_URL =
  process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";

export async function authedRequest(
  method: "GET" | "POST",
  path: string,
  cookie: string,
): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: cookie ? { cookie } : {},
  });
  return { status: res.status, body: await res.json() };
}

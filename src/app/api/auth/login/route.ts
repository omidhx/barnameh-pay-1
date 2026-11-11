import { z } from "zod";
import { login } from "@/modules/auth";
import { jsonError, jsonOk, newCorrelationId } from "@/lib/api/respond";
import { normalizeMobile } from "@/lib/normalize/phone";
import { normalizeDigits } from "@/lib/normalize/digits";

export const runtime = "nodejs";

const loginSchema = z.object({
  mobile: z.string().min(4).max(30),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request): Promise<Response> {
  const correlationId = newCorrelationId();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
  const userAgent = request.headers.get("user-agent") ?? undefined;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("VALIDATION_ERROR", correlationId);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", correlationId);
  }

  const mobileCheck = normalizeMobile(normalizeDigits(parsed.data.mobile));
  if (!mobileCheck.ok) {
    return jsonError("AUTH_INVALID_CREDENTIALS", correlationId);
  }

  const result = await login(parsed.data.mobile, parsed.data.password, {
    ip,
    userAgent,
    correlationId,
  });

  if ("code" in result) {
    // Deliberately generic (threat model 10.5): unknown mobile, disabled, locked
    // and wrong password are indistinguishable from the outside.
    return jsonError("AUTH_INVALID_CREDENTIALS", correlationId);
  }

  await setSessionCookieFor(result.session.token, result.session.expiresAt);
  return jsonOk({ user: result.user, permissions: result.permissions }, 200);
}

async function setSessionCookieFor(token: string, expiresAt: Date): Promise<void> {
  const { setSessionCookie } = await import("@/lib/auth/session");
  await setSessionCookie(token, expiresAt);
}

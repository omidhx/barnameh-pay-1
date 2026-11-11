import { getCurrentPanelUser } from "@/lib/auth/session";
import { jsonError, jsonOk, newCorrelationId } from "@/lib/api/respond";

export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  const context = await getCurrentPanelUser();
  if (!context) {
    return jsonError("AUTH_SESSION_EXPIRED", newCorrelationId());
  }
  return jsonOk({ user: context.user, permissions: context.permissions });
}

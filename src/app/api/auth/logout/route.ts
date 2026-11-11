import { logout } from "@/modules/auth";
import { getCurrentPanelUser, clearSessionCookie, PANEL_SESSION_COOKIE } from "@/lib/auth/session";
import { jsonOk } from "@/lib/api/respond";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const user = await getCurrentPanelUser();
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${PANEL_SESSION_COOKIE}=`))
    ?.split("=")[1];

  await logout(token, {
    userId: user?.user.id,
    organizationId: user?.user.organizationId,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });

  await clearSessionCookie();
  return jsonOk({ loggedOut: true });
}

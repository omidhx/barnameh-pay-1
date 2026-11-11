import type { ErrorCode } from "@/lib/errors/catalog";
import { getError } from "@/lib/errors/catalog";

// Standard API envelope (api-contracts): {ok, data, error:{code, humanMessage,
// retryable, correlationId}}. correlationId chains the HTTP request to logs.

export function newCorrelationId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

export function jsonOk<T>(data: T, status = 200): Response {
  return Response.json({ ok: true, data, error: null }, { status });
}

export interface ApiErrorBody {
  code: ErrorCode;
  correlationId?: string;
  /** Overrides the catalog humanMessage (rare — e.g. field-level details). */
  humanMessage?: string;
}

export function jsonError(
  error: ApiErrorBody | ErrorCode,
  correlationId = newCorrelationId(),
): Response {
  const body = typeof error === "string" ? { code: error } : error;
  const def = getError(body.code);
  return Response.json(
    {
      ok: false,
      data: null,
      error: {
        code: body.code,
        humanMessage: body.humanMessage ?? def.humanMessage,
        retryable: def.retryable,
        correlationId,
      },
    },
    { status: def.httpStatus },
  );
}

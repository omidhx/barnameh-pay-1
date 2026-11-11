import { normalizeDigits } from "./digits";

// Mobile normalization (business rules §5, acceptance criteria 36):
// +98/0098/98 prefixes and Persian/Arabic digits → 09xxxxxxxxx.
// Invalid → INVALID marker; callers map it to the row-level error.

export type MobileNormalization =
  | { ok: true; mobile: string }
  | { ok: false; reason: "INVALID" };

export function normalizeMobile(raw: string): MobileNormalization {
  const latin = normalizeDigits(raw).replace(/[\s()\u200c-]/g, "");
  if (latin.length === 0) return { ok: false, reason: "INVALID" };

  let local = latin;
  if (local.startsWith("+98")) local = local.slice(3);
  else if (local.startsWith("0098")) local = local.slice(4);
  else if (local.startsWith("98") && local.length === 12) local = local.slice(2);

  if (local.startsWith("9") && local.length === 10) local = `0${local}`;

  if (!/^09\d{9}$/.test(local)) return { ok: false, reason: "INVALID" };
  return { ok: true, mobile: local };
}

/** Driver mobile masking for logs/reports: 0912***1234 (threat model 10.4). */
export function maskMobile(mobile: string): string {
  if (!/^09\d{9}$/.test(mobile)) return "***";
  return `${mobile.slice(0, 4)}***${mobile.slice(7)}`;
}

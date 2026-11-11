import { describe, expect, it } from "vitest";
import { ERROR_CATALOG, getError } from "@/lib/errors/catalog";
import { ROLE_DEFAULT_PERMISSIONS, PERMISSIONS } from "@/lib/permissions/catalog";
import { getEffectivePermissions, hasPermission } from "@/lib/permissions/check";
import { normalizeDigits } from "@/lib/normalize/digits";
import { maskMobile, normalizeMobile } from "@/lib/normalize/phone";

// Error catalog integrity (src/lib/errors/catalog.ts — single source of Persian messages)
describe("error catalog", () => {
  it("has unique codes", () => {
    const codes = Object.keys(ERROR_CATALOG);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("every entry has a non-empty Persian message and action hint", () => {
    for (const def of Object.values(ERROR_CATALOG)) {
      expect(def.humanMessage.length, def.code).toBeGreaterThan(3);
      expect(def.actionHint.length, def.code).toBeGreaterThan(3);
      expect(typeof def.retryable, def.code).toBe("boolean");
      expect(def.httpStatus, def.code).toBeGreaterThanOrEqual(200);
    }
  });

  it("key guard codes exist with contract HTTP statuses", () => {
    expect(getError("PAYMENT_STATE_CONFLICT").httpStatus).toBe(409);
    expect(getError("COMMITMENT_NOT_ACCEPTED").httpStatus).toBe(403);
    expect(getError("IDEMPOTENCY_KEY_REUSED").httpStatus).toBe(409);
    expect(getError("GATEWAY_AMOUNT_MISMATCH").httpStatus).toBe(409);
  });
});

// Role defaults + grants (master spec 3.2/3.3)
describe("permissions", () => {
  it("OWNER and MANAGER hold all 15 sensitive permissions", () => {
    expect(ROLE_DEFAULT_PERMISSIONS.OWNER).toEqual(PERMISSIONS);
    expect(ROLE_DEFAULT_PERMISSIONS.MANAGER).toEqual(PERMISSIONS);
  });

  it("SUPERVISOR can delegate review; OPERATOR and TECH_ADMIN hold none by default", () => {
    expect(ROLE_DEFAULT_PERMISSIONS.SUPERVISOR).toContain("DELEGATE_REVIEW");
    expect(ROLE_DEFAULT_PERMISSIONS.OPERATOR).toHaveLength(0);
    expect(ROLE_DEFAULT_PERMISSIONS.TECH_ADMIN).toHaveLength(0);
  });

  it("explicit grant extends the role default (delegation flow)", () => {
    const effective = getEffectivePermissions("OPERATOR", ["VERIFY_PAYMENT"]);
    expect(hasPermission(effective, "VERIFY_PAYMENT")).toBe(true);
    expect(hasPermission(effective, "ISSUE_RELEASE")).toBe(false);
  });
});

// Digit + mobile normalization (acceptance criteria 36)
describe("normalizeDigits", () => {
  it("converts Persian and Arabic digits, keeps leading zeros", () => {
    expect(normalizeDigits("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
    expect(normalizeDigits("٠٩١٢٣٤٥٦٧٨٩")).toBe("09123456789");
    expect(normalizeDigits("  12۳4 ")).toBe("1234");
  });
});

describe("normalizeMobile", () => {
  it.each([
    ["09123456789", "09123456789"],
    ["+989123456789", "09123456789"],
    ["00989123456789", "09123456789"],
    ["989123456789", "09123456789"],
    ["9123456789", "09123456789"],
    ["۰۹۱۲۳۴۵۶۷۸۹", "09123456789"],
    ["0912 345 6789", "09123456789"],
  ])("normalizes %s → %s", (input, expected) => {
    expect(normalizeMobile(input)).toEqual({ ok: true, mobile: expected });
  });

  it.each(["12345678901", "0912345", "091234567890", "abc", "09999999999x"])(
    "rejects invalid %s",
    (input) => {
      expect(normalizeMobile(input)).toEqual({ ok: false, reason: "INVALID" });
    },
  );

  it("masks mobiles for logs", () => {
    expect(maskMobile("09123456789")).toBe("0912***6789");
  });
});

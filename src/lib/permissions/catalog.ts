// The 15 sensitive permissions — master spec 3.3 (exact values from ch 7 `user_permissions`).

export const PERMISSIONS = [
  "VERIFY_PAYMENT",
  "ISSUE_RELEASE",
  "CHANGE_PAYOUT_ACCOUNT",
  "EDIT_AMOUNT_AFTER_LINK",
  "CORRECT_AMOUNT_AFTER_PAYMENT",
  "RECORD_REFUND",
  "APPROVE_REFUND",
  "REPLACE_PDF",
  "CHANGE_DRIVER_MOBILE",
  "CANCEL_WAYBILL",
  "EXPORT_FINANCIAL",
  "MANAGE_USERS",
  "DELEGATE_REVIEW",
  "MANAGE_PAYMENT_GATEWAYS",
  "MANAGE_BANK_CARDS",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type PanelRole = "OWNER" | "MANAGER" | "SUPERVISOR" | "OPERATOR" | "TECH_ADMIN";

/**
 * Role defaults (master spec 3.2) — the base map. Explicit `user_permissions`
 * rows override/extend per user (delegation by SUPERVISOR).
 * OPERATOR gets sensitive permissions only via grants; TECH_ADMIN gets none
 * (its scope is the technical-health panel, deliberately outside financial data).
 */
export const ROLE_DEFAULT_PERMISSIONS: Record<PanelRole, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  MANAGER: PERMISSIONS, // in the absence of a SUPERVISOR, delegation falls back to the manager (ch 3.2)
  SUPERVISOR: [
    "VERIFY_PAYMENT",
    "ISSUE_RELEASE",
    "RECORD_REFUND",
    "APPROVE_REFUND",
    "DELEGATE_REVIEW",
  ],
  OPERATOR: [],
  TECH_ADMIN: [],
};

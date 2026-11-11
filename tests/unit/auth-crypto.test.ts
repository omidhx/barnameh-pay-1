import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { stableStringify } from "@/lib/audit/recorder";
import { hashSessionToken, generateSessionToken } from "@/lib/auth/session";

// Argon2id per threat model 10.5.
describe("password hashing", () => {
  it("hashes and verifies with Argon2id", async () => {
    const stored = await hashPassword("S3cure!Pass");
    expect(stored.startsWith("$argon2id$")).toBe(true);
    const result = await verifyPassword(stored, "S3cure!Pass");
    expect(result.valid).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const stored = await hashPassword("S3cure!Pass");
    expect((await verifyPassword(stored, "wrong")).valid).toBe(false);
  });

  it("treats a malformed stored hash as invalid, not a crash", async () => {
    expect((await verifyPassword("not-a-hash", "S3cure!Pass")).valid).toBe(false);
  });
});

// Audit chain canonicalization — deterministic JSON so row_hash is reproducible.
describe("audit stableStringify", () => {
  it("is key-order independent", () => {
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }));
  });

  it("handles nesting, arrays and empty values", () => {
    expect(stableStringify(null)).toBe("");
    expect(stableStringify(undefined)).toBe("");
    expect(stableStringify({ x: [1, { y: "ز" }] })).toBe('{"x":[1,{"y":"ز"}]}');
  });
});

// Session tokens are stored HMAC-hashed (threat model release minimum 15.5).
describe("session token hashing", () => {
  it("generates 256-bit base64url tokens", () => {
    const token = generateSessionToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toEqual(generateSessionToken());
  });

  it("hashes deterministically without exposing the raw token", () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });
});

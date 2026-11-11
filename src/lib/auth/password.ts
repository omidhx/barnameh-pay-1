// Password hashing — Argon2id per threat model 10.5 (first-choice algorithm).
// Defaults below match OWASP: Argon2id, m=19456 KiB, t=2, p=1.

import { hash, verify } from "@node-rs/argon2";

// @node-rs/argon2 defaults are exactly what we need (threat model 10.5):
// Argon2id, m=19456 KiB, t=2, p=1 — set explicitly below (Algorithm is a
// const enum and defaults to Argon2id, so it is passed via the numeric value).
const ARGON2_OPTIONS = {
  algorithm: 2 satisfies number, // Algorithm.Argon2id
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export interface PasswordVerification {
  valid: boolean;
  /** true when the stored hash uses weaker parameters and should be re-hashed. */
  needsRehash: boolean;
}

export async function verifyPassword(
  storedHash: string,
  plain: string,
): Promise<PasswordVerification> {
  try {
    const result = await verify(storedHash, plain, ARGON2_OPTIONS);
    return { valid: result, needsRehash: !result ? false : true };
  } catch {
    // Malformed stored hash — treat as invalid credential, never as a crash.
    return { valid: false, needsRehash: false };
  }
}

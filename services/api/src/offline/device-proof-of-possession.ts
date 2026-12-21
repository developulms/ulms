import { createPublicKey, randomBytes, randomUUID, verify } from "node:crypto";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const NONCE = /^[A-Za-z0-9_-]{43}$/;
const MAX_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const CLOCK_SKEW_MS = 30 * 1000;

export interface DeviceProofChallenge {
  readonly challengeId: string;
  readonly tenantId: string;
  readonly subjectId: string;
  readonly deviceId: string;
  readonly nonce: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export interface DeviceProofChallengeInput {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly deviceId: string;
  readonly now: number;
  readonly ttlMs?: number;
}

export interface DeviceProofVerificationInput {
  readonly challenge: DeviceProofChallenge;
  readonly expectedTenantId: string;
  readonly expectedSubjectId: string;
  readonly expectedDeviceId: string;
  readonly publicKeyPem: string;
  readonly signature: string;
  readonly now: number;
}

export interface DeviceProofDecision {
  readonly allowed: boolean;
  readonly code: string;
}

function validId(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function canonicalMessage(challenge: DeviceProofChallenge): Buffer {
  return Buffer.from([
    "ULMS-DEVICE-PROOF-V1",
    challenge.challengeId,
    challenge.tenantId,
    challenge.subjectId,
    challenge.deviceId,
    challenge.nonce,
    String(challenge.issuedAt),
    String(challenge.expiresAt)
  ].join("\n"), "utf8");
}

/**
 * Creates a short-lived, identity-bound challenge. The caller must persist it
 * and enforce one-time consumption transactionally before accepting enrollment.
 */
export function createDeviceProofChallenge(input: DeviceProofChallengeInput): DeviceProofChallenge {
  if (!input || !validId(input.tenantId) || !validId(input.subjectId) || !validId(input.deviceId)) {
    throw new TypeError("Trusted tenant, subject and device identifiers are required.");
  }
  if (!Number.isSafeInteger(input.now) || input.now < 0) {
    throw new TypeError("Challenge issue time must be a non-negative safe integer.");
  }
  const ttlMs = input.ttlMs ?? 120_000;
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1_000 || ttlMs > MAX_CHALLENGE_TTL_MS ||
      !Number.isSafeInteger(input.now + ttlMs)) {
    throw new TypeError("Challenge lifetime must be between one second and five minutes.");
  }
  return Object.freeze({
    challengeId: randomUUID(),
    tenantId: input.tenantId,
    subjectId: input.subjectId,
    deviceId: input.deviceId,
    nonce: randomBytes(32).toString("base64url"),
    issuedAt: input.now,
    expiresAt: input.now + ttlMs
  });
}

/**
 * Verifies an Ed25519 proof over the complete challenge binding. This is a
 * cryptographic verifier only: callers must atomically consume the challenge,
 * persist device state, and emit audit/outbox events in the same transaction.
 */
export function verifyDeviceProofOfPossession(input: DeviceProofVerificationInput): DeviceProofDecision {
  const challenge = input?.challenge;
  if (!challenge || !validId(challenge.challengeId) ||
      !validId(challenge.tenantId) || !validId(challenge.subjectId) || !validId(challenge.deviceId) ||
      typeof challenge.nonce !== "string" || !NONCE.test(challenge.nonce) ||
      !Number.isSafeInteger(challenge.issuedAt) || !Number.isSafeInteger(challenge.expiresAt) ||
      challenge.issuedAt < 0 || challenge.expiresAt <= challenge.issuedAt ||
      challenge.expiresAt - challenge.issuedAt > MAX_CHALLENGE_TTL_MS) {
    return { allowed: false, code: "DEVICE_CHALLENGE_INVALID" };
  }
  if (!validId(input.expectedTenantId) || !validId(input.expectedSubjectId) || !validId(input.expectedDeviceId) ||
      challenge.tenantId !== input.expectedTenantId ||
      challenge.subjectId !== input.expectedSubjectId ||
      challenge.deviceId !== input.expectedDeviceId) {
    return { allowed: false, code: "DEVICE_CHALLENGE_BINDING_MISMATCH" };
  }
  if (!Number.isSafeInteger(input.now) || input.now < 0 ||
      input.now < challenge.issuedAt - CLOCK_SKEW_MS || input.now >= challenge.expiresAt) {
    return { allowed: false, code: "DEVICE_CHALLENGE_EXPIRED_OR_INVALID_TIME" };
  }
  if (typeof input.publicKeyPem !== "string" || input.publicKeyPem.length < 1 ||
      input.publicKeyPem.length > 16_384 || typeof input.signature !== "string" ||
      !/^[A-Za-z0-9_-]{86}$/.test(input.signature)) {
    return { allowed: false, code: "DEVICE_PROOF_FORMAT_INVALID" };
  }
  try {
    const publicKey = createPublicKey(input.publicKeyPem);
    if (publicKey.asymmetricKeyType !== "ed25519") {
      return { allowed: false, code: "DEVICE_PUBLIC_KEY_ALGORITHM_UNSUPPORTED" };
    }
    const signature = Buffer.from(input.signature, "base64url");
    if (signature.length !== 64 || signature.toString("base64url") !== input.signature) {
      return { allowed: false, code: "DEVICE_PROOF_FORMAT_INVALID" };
    }
    const allowed = verify(null, canonicalMessage(challenge), publicKey, signature);
    return allowed
      ? { allowed: true, code: "DEVICE_PROOF_VERIFIED" }
      : { allowed: false, code: "DEVICE_PROOF_INVALID" };
  } catch {
    return { allowed: false, code: "DEVICE_PUBLIC_KEY_INVALID" };
  }
}

export interface SystemWorkerIdentity {
  readonly workerId: string;
  readonly audience: "ulms-system-worker";
  readonly correlationId: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
  readonly permissions: readonly string[];
}

/**
 * A production implementation must authenticate a signed, short-lived
 * worker credential, enforce issuer/audience/key rotation/revocation and
 * resolve permissions from server-controlled worker assignments.
 */
export interface TrustedSystemWorkerCredentialVerifier {
  verify(credential: string): Promise<unknown | null>;
}

export const TRUSTED_SYSTEM_WORKER_VERIFIER = Symbol("ULMS_TRUSTED_SYSTEM_WORKER_VERIFIER");

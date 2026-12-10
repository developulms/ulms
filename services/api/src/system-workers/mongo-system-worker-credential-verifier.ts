import { createPublicKey, verify as verifySignature } from "node:crypto";
import { SystemWorkerMongoService } from "./system-worker-mongo.service";
import { TrustedSystemWorkerCredentialVerifier } from "./system-worker.types";

type JsonRecord = Record<string, unknown>;
type SigningJwk = {
  readonly kty?: unknown;
  readonly kid?: unknown;
  readonly n?: unknown;
  readonly e?: unknown;
  readonly use?: unknown;
  readonly alg?: unknown;
  readonly key_ops?: unknown;
};

export interface SystemWorkerVerifierOptions {
  readonly issuer: string;
  readonly audience: string;
  readonly jwksUri: string;
  readonly fetcher?: typeof fetch;
  readonly jwksCacheTtlMs?: number;
  readonly clockToleranceSeconds?: number;
}

const MAX_TOKEN_LENGTH = 8192;
const MAX_JWKS_BYTES = 65_536;
const MAX_JWKS_KEYS = 20;
const MAX_WORKER_LIFETIME_SECONDS = 900;

function plainRecord(value: unknown): value is JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function own(value: JsonRecord, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function decode(segment: string): Buffer | null {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) return null;
  try {
    const bytes = Buffer.from(segment, "base64url");
    return bytes.toString("base64url") === segment ? bytes : null;
  } catch {
    return null;
  }
}

function decodeRecord(segment: string): JsonRecord | null {
  const bytes = decode(segment);
  if (!bytes) return null;
  try {
    const value: unknown = JSON.parse(bytes.toString("utf8"));
    return plainRecord(value) ? value : null;
  } catch {
    return null;
  }
}

async function readBoundedBody(response: Response, maximumBytes: number): Promise<string> {
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength) || !Number.isSafeInteger(Number(contentLength)) ||
        Number(contentLength) > maximumBytes) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error("System-worker JWKS response exceeds its size limit.");
    }
  }
  if (!response.body) throw new Error("System-worker JWKS response has no body.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let totalBytes = 0;
  let result = "";
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      totalBytes += item.value.byteLength;
      if (totalBytes > maximumBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("System-worker JWKS response exceeds its size limit.");
      }
      result += decoder.decode(item.value, { stream: true });
    }
    result += decoder.decode();
    return result;
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function validHttps(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function systemWorkerVerifierOptionsFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env
): SystemWorkerVerifierOptions | null {
  const issuer = environment.SYSTEM_WORKER_ISSUER?.trim();
  const audience = environment.SYSTEM_WORKER_AUDIENCE?.trim();
  const jwksUri = environment.SYSTEM_WORKER_JWKS_URI?.trim();
  if (!issuer || !audience || !jwksUri ||
      issuer.length > 2048 || audience.length > 512 || jwksUri.length > 2048 ||
      !validHttps(issuer) || !validHttps(jwksUri)) return null;
  return Object.freeze({ issuer, audience, jwksUri });
}

/**
 * RS256 verifier for short-lived platform-worker credentials. Token claims
 * identify the worker and credential; permissions are loaded only from the
 * platform-controlled worker registry. A jti revocation record invalidates
 * an otherwise valid token immediately.
 */
export class MongoSystemWorkerCredentialVerifier implements TrustedSystemWorkerCredentialVerifier {
  private readonly fetcher: typeof fetch;
  private readonly cacheTtlMs: number;
  private readonly clockToleranceSeconds: number;
  private cachedKeys: readonly SigningJwk[] | null = null;
  private cacheExpiresAt = 0;
  private inFlight: Promise<readonly SigningJwk[]> | null = null;

  constructor(
    private readonly options: SystemWorkerVerifierOptions,
    private readonly mongo: SystemWorkerMongoService
  ) {
    this.fetcher = options.fetcher ?? fetch;
    this.cacheTtlMs = options.jwksCacheTtlMs ?? 300_000;
    this.clockToleranceSeconds = options.clockToleranceSeconds ?? 30;
  }

  isConfigured(): boolean {
    return validHttps(this.options.issuer) &&
      validHttps(this.options.jwksUri) &&
      this.options.audience.length > 0 &&
      Number.isInteger(this.cacheTtlMs) && this.cacheTtlMs >= 1000 &&
      this.cacheTtlMs <= 3_600_000 &&
      Number.isInteger(this.clockToleranceSeconds) &&
      this.clockToleranceSeconds >= 0 && this.clockToleranceSeconds <= 120 &&
      this.mongo.isConnected;
  }

  async verify(credential: string): Promise<unknown | null> {
    if (!this.isConfigured() || typeof credential !== "string" ||
        credential.length === 0 || credential.length > MAX_TOKEN_LENGTH ||
        credential !== credential.trim()) return null;
    try {
      const claims = await this.verifyJwt(credential);
      if (!claims) return null;
      const workerId = own(claims, "sub");
      const jti = own(claims, "jti");
      const correlationId = own(claims, "correlation_id");
      if (typeof workerId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(workerId) ||
          typeof jti !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(jti) ||
          typeof correlationId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(correlationId)) return null;

      const revoked = await this.mongo.db.collection<{ _id: string }>(
        "platform_system_worker_revocations"
      ).findOne({ _id: jti });
      if (revoked) return null;

      const assignment = await this.mongo.db.collection<{
        readonly _id: string;
        readonly enabled: boolean;
        readonly permissions: readonly string[];
      }>("platform_system_workers").findOne({ _id: workerId, enabled: true });
      if (!assignment || assignment._id !== workerId || assignment.enabled !== true ||
          !Array.isArray(assignment.permissions) || assignment.permissions.length === 0 ||
          assignment.permissions.length > 100) return null;

      const permissions: string[] = [];
      const seen = new Set<string>();
      for (let index = 0; index < assignment.permissions.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(assignment.permissions, String(index));
        if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
            typeof descriptor.value !== "string" ||
            !/^[A-Za-z0-9._:-]{1,128}$/.test(descriptor.value) ||
            seen.has(descriptor.value)) return null;
        seen.add(descriptor.value);
        permissions.push(descriptor.value);
      }
      if (Reflect.ownKeys(assignment.permissions).length !== permissions.length + 1) return null;

      return Object.freeze({
        workerId,
        audience: "ulms-system-worker" as const,
        correlationId,
        issuedAt: (own(claims, "iat") as number) * 1000,
        expiresAt: (own(claims, "exp") as number) * 1000,
        permissions: Object.freeze(permissions)
      });
    } catch {
      // Key retrieval, database, parsing and signature errors fail closed.
      return null;
    }
  }

  private async verifyJwt(token: string): Promise<JsonRecord | null> {
    const segments = token.split(".");
    if (segments.length !== 3) return null;
    const [encodedHeader, encodedClaims, encodedSignature] = segments;
    const header = decodeRecord(encodedHeader);
    const claims = decodeRecord(encodedClaims);
    const signature = decode(encodedSignature);
    if (!header || !claims || !signature ||
        own(header, "alg") !== "RS256" ||
        (own(header, "typ") !== undefined && own(header, "typ") !== "JWT")) return null;
    const kid = own(header, "kid");
    if (typeof kid !== "string" || kid.length === 0 || kid.length > 128) return null;

    let keys = await this.getKeys(false);
    let matches = keys.filter((key) => key.kid === kid);
    // A previously unseen kid can indicate legitimate issuer key rotation.
    // Refresh once before rejecting, while retaining the bounded fetch/cache.
    if (matches.length === 0) {
      keys = await this.getKeys(true);
      matches = keys.filter((key) => key.kid === kid);
    }
    if (matches.length !== 1) return null;
    const jwk = matches[0];
    if (jwk.kty !== "RSA" || typeof jwk.n !== "string" || typeof jwk.e !== "string" ||
        (jwk.use !== undefined && jwk.use !== "sig") ||
        (jwk.alg !== undefined && jwk.alg !== "RS256") ||
        (jwk.key_ops !== undefined &&
          (!Array.isArray(jwk.key_ops) || !jwk.key_ops.includes("verify")))) return null;

    const publicKey = createPublicKey({ key: jwk as never, format: "jwk" });
    if (!verifySignature(
      "RSA-SHA256",
      Buffer.from(encodedHeader + "." + encodedClaims, "ascii"),
      publicKey,
      signature
    )) return null;

    const issuer = own(claims, "iss");
    const audience = own(claims, "aud");
    const issuedAt = own(claims, "iat");
    const notBefore = own(claims, "nbf");
    const expiresAt = own(claims, "exp");
    const now = Math.floor(Date.now() / 1000);
    const tolerance = this.clockToleranceSeconds;
    if (issuer !== this.options.issuer ||
        !(audience === this.options.audience ||
          (Array.isArray(audience) && audience.length === 1 && audience[0] === this.options.audience)) ||
        typeof issuedAt !== "number" || !Number.isSafeInteger(issuedAt) ||
        typeof expiresAt !== "number" || !Number.isSafeInteger(expiresAt) ||
        issuedAt > now + tolerance || expiresAt <= now - tolerance ||
        expiresAt <= issuedAt || expiresAt - issuedAt > MAX_WORKER_LIFETIME_SECONDS ||
        (notBefore !== undefined &&
          (typeof notBefore !== "number" || !Number.isSafeInteger(notBefore) || notBefore > now + tolerance))) {
      return null;
    }
    return claims;
  }

  private async getKeys(forceRefresh: boolean): Promise<readonly SigningJwk[]> {
    if (!forceRefresh && this.cachedKeys && Date.now() < this.cacheExpiresAt) return this.cachedKeys;
    if (!forceRefresh && this.inFlight) return this.inFlight;
    const request = this.fetchKeys();
    this.inFlight = request;
    try {
      const keys = await request;
      this.cachedKeys = keys;
      this.cacheExpiresAt = Date.now() + this.cacheTtlMs;
      return keys;
    } finally {
      if (this.inFlight === request) this.inFlight = null;
    }
  }

  private async fetchKeys(): Promise<readonly SigningJwk[]> {
    const response = await this.fetcher(this.options.jwksUri, {
      method: "GET",
      redirect: "error",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error("System-worker JWKS endpoint returned a non-success status.");
    const body = await readBoundedBody(response, MAX_JWKS_BYTES);
    const document: unknown = JSON.parse(body);
    if (!plainRecord(document)) throw new Error("System-worker JWKS document is malformed.");
    const keys = own(document, "keys");
    if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_JWKS_KEYS) {
      throw new Error("System-worker JWKS key set is malformed.");
    }
    const snapshots: SigningJwk[] = [];
    for (const candidate of keys) {
      if (!plainRecord(candidate)) throw new Error("System-worker JWKS contains a malformed key.");
      const kid = own(candidate, "kid");
      if (typeof kid !== "string" || kid.length === 0 || kid.length > 128) {
        throw new Error("System-worker JWKS contains an invalid key identifier.");
      }
      snapshots.push(Object.freeze({
        kty: own(candidate, "kty"),
        kid,
        n: own(candidate, "n"),
        e: own(candidate, "e"),
        use: own(candidate, "use"),
        alg: own(candidate, "alg"),
        key_ops: own(candidate, "key_ops")
      }));
    }
    return Object.freeze(snapshots);
  }
}

import { createPublicKey, verify as verifySignature } from "node:crypto";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { TrustedCredentialResolver } from "./credential-resolver";
import { TrustedIdentityDirectory } from "./trusted-identity-directory";

type JwtRecord = Record<string, unknown>;
type SigningJwk = {
  readonly kty?: unknown;
  readonly kid?: unknown;
  readonly n?: unknown;
  readonly e?: unknown;
  readonly use?: unknown;
  readonly alg?: unknown;
  readonly key_ops?: unknown;
};

export interface OidcCredentialResolverOptions {
  readonly issuer: string;
  readonly audience: string;
  readonly jwksUri: string;
  readonly clockToleranceSeconds?: number;
  readonly jwksCacheTtlMs?: number;
  readonly fetcher?: typeof fetch;
  readonly mfaAmrValues?: readonly string[];
  readonly mfaMaxAgeSeconds?: number;
}

const MAX_TOKEN_LENGTH = 8192;
const MAX_JWKS_BYTES = 65_536;
const MAX_JWKS_KEYS = 20;
const MAX_ACCESS_TOKEN_LIFETIME_SECONDS = 3600;
const DEFAULT_CLOCK_TOLERANCE_SECONDS = 60;
const DEFAULT_JWKS_CACHE_TTL_MS = 300_000;
// Only the explicit provider MFA marker is trusted by default. Methods such as
// OTP or a hardware key can be single-factor on their own; deployments may
// opt in to provider-specific AMR values after validating their semantics.
const DEFAULT_MFA_AMR_VALUES = Object.freeze(["mfa"]);

function isPlainRecord(value: unknown): value is JwtRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownValue(value: JwtRecord, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash;
  } catch {
    return false;
  }
}

function decodeBase64Url(segment: string): Buffer | null {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) return null;
  try {
    const decoded = Buffer.from(segment, "base64url");
    return decoded.toString("base64url") === segment ? decoded : null;
  } catch {
    return null;
  }
}

function decodeJsonSegment(segment: string): JwtRecord | null {
  const bytes = decodeBase64Url(segment);
  if (!bytes) return null;
  try {
    const value: unknown = JSON.parse(bytes.toString("utf8"));
    return isPlainRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function isAudienceMatch(value: unknown, audience: string): boolean {
  if (typeof value === "string") return value === audience;
  if (!Array.isArray(value) || value.length === 0 || value.length > 10) return false;
  const values: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        typeof descriptor.value !== "string") return false;
    values.push(descriptor.value);
  }
  return values.includes(audience);
}

function readMfaAmr(value: unknown, accepted: readonly string[]): boolean {
  const values = typeof value === "string"
    ? [value]
    : Array.isArray(value) && value.length <= 20
      ? value
      : [];
  return values.some((item) => typeof item === "string" && accepted.includes(item));
}

export function oidcOptionsFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env
): OidcCredentialResolverOptions | null {
  const issuer = environment.OIDC_ISSUER?.trim();
  const audience = environment.OIDC_AUDIENCE?.trim();
  const jwksUri = environment.OIDC_JWKS_URI?.trim();
  if (!issuer || !audience || !jwksUri ||
      issuer.length > 2048 || audience.length > 512 || jwksUri.length > 2048 ||
      !isHttpsUrl(issuer) || !isHttpsUrl(jwksUri)) return null;

  const mfaAmrValues = environment.OIDC_MFA_AMR_VALUES
    ?.split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  return Object.freeze({
    issuer,
    audience,
    jwksUri,
    ...(mfaAmrValues?.length ? { mfaAmrValues: Object.freeze(mfaAmrValues) } : {})
  });
}

/**
 * Minimal OIDC JWT access-token verifier. Only asymmetric RS256 signatures
 * are accepted. Membership, roles and permissions are resolved from the
 * server-controlled identity directory, never from JWT entitlement claims.
 */
export class OidcCredentialResolver implements TrustedCredentialResolver {
  private readonly fetcher: typeof fetch;
  private readonly clockToleranceSeconds: number;
  private readonly jwksCacheTtlMs: number;
  private readonly acceptedMfaAmrValues: readonly string[];
  private readonly mfaMaxAgeSeconds: number;
  private cachedJwks: readonly SigningJwk[] | null = null;
  private cachedJwksUntil = 0;
  private jwksRequest: Promise<readonly SigningJwk[]> | null = null;

  constructor(
    private readonly options: OidcCredentialResolverOptions,
    private readonly directory: TrustedIdentityDirectory
  ) {
    this.fetcher = options.fetcher ?? fetch;
    this.clockToleranceSeconds = options.clockToleranceSeconds ?? DEFAULT_CLOCK_TOLERANCE_SECONDS;
    this.jwksCacheTtlMs = options.jwksCacheTtlMs ?? DEFAULT_JWKS_CACHE_TTL_MS;
    this.acceptedMfaAmrValues = Object.freeze([...(options.mfaAmrValues ?? DEFAULT_MFA_AMR_VALUES)]);
    this.mfaMaxAgeSeconds = options.mfaMaxAgeSeconds ?? 300;
  }

  isConfigured(): boolean {
    return isHttpsUrl(this.options.issuer) &&
      isHttpsUrl(this.options.jwksUri) &&
      this.options.audience.length > 0 &&
      Number.isInteger(this.clockToleranceSeconds) &&
      this.clockToleranceSeconds >= 0 &&
      this.clockToleranceSeconds <= 300 &&
      Number.isInteger(this.jwksCacheTtlMs) &&
      this.jwksCacheTtlMs >= 1000 &&
      this.jwksCacheTtlMs <= 3_600_000 &&
      Number.isInteger(this.mfaMaxAgeSeconds) &&
      this.mfaMaxAgeSeconds >= 30 &&
      this.mfaMaxAgeSeconds <= 3600 &&
      this.directory.isConfigured();
  }

  async resolve(credential: string, tenantHint?: string): Promise<UlmsAuthenticatedPrincipal | null> {
    if (!this.isConfigured() ||
        typeof credential !== "string" ||
        credential.length === 0 ||
        credential.length > MAX_TOKEN_LENGTH ||
        (tenantHint !== undefined && (tenantHint.length === 0 || tenantHint.length > 128))) return null;

    try {
      const claims = await this.verifyAccessToken(credential);
      if (!claims) return null;

      const subjectId = ownValue(claims, "sub");
      if (typeof subjectId !== "string" || subjectId.length === 0 || subjectId.length > 128 ||
          subjectId !== subjectId.trim()) return null;

      const now = Math.floor(Date.now() / 1000);
      const authTime = ownValue(claims, "auth_time");
      const rawAmr = ownValue(claims, "amr");
      const rawAcr = ownValue(claims, "acr");
      const authenticationMethods = Array.isArray(rawAmr) && rawAmr.length <= 20 &&
        rawAmr.every((method) => typeof method === "string" && method.length > 0 && method.length <= 64)
        ? Object.freeze([...rawAmr] as string[])
        : undefined;
      const authenticationContext = Object.freeze({
        ...(typeof rawAcr === "string" && rawAcr.length > 0 && rawAcr.length <= 256 && rawAcr === rawAcr.trim()
          ? { acr: rawAcr } : {}),
        ...(authenticationMethods === undefined ? {} : { amr: authenticationMethods }),
        ...(typeof authTime === "number" && Number.isSafeInteger(authTime) && authTime >= 0
          ? { authTime } : {})
      });
      const hasAuthenticationContext = Object.keys(authenticationContext).length > 0;
      const mfaVerified = authenticationMethods !== undefined &&
        readMfaAmr(authenticationMethods, this.acceptedMfaAmrValues) &&
        typeof authTime === "number" &&
        Number.isSafeInteger(authTime) &&
        authTime <= now + this.clockToleranceSeconds &&
        authTime >= now - this.mfaMaxAgeSeconds;
      const tokenId = ownValue(claims, "jti");
      if (typeof tokenId !== "string" || tokenId.length === 0 ||
          tokenId.length > 128 || tokenId !== tokenId.trim()) return null;
      if (await this.directory.isTokenRevoked(tokenId, subjectId)) return null;

      const principal = await this.directory.resolve(subjectId, tenantHint, mfaVerified);
      if (!principal || principal.subjectId !== subjectId) return null;
      const tokenExpiry = ownValue(claims, "exp");
      if (typeof tokenExpiry !== "number" || !Number.isSafeInteger(tokenExpiry)) return null;
      return Object.freeze({
        ...principal,
        tokenId,
        tokenExpiresAt: tokenExpiry,
        ...(hasAuthenticationContext ? { authenticationContext } : {})
      });
    } catch {
      // Network, parsing, key and signature failures all fail closed.
      return null;
    }
  }

  private async verifyAccessToken(token: string): Promise<JwtRecord | null> {
    const segments = token.split(".");
    if (segments.length !== 3) return null;
    const [encodedHeader, encodedClaims, encodedSignature] = segments;
    const header = decodeJsonSegment(encodedHeader);
    const claims = decodeJsonSegment(encodedClaims);
    const signature = decodeBase64Url(encodedSignature);
    if (!header || !claims || !signature) return null;

    const algorithm = ownValue(header, "alg");
    const keyId = ownValue(header, "kid");
    const tokenType = ownValue(header, "typ");
    if (algorithm !== "RS256" ||
        typeof keyId !== "string" ||
        keyId.length === 0 ||
        keyId.length > 128 ||
        (tokenType !== undefined && tokenType !== "JWT")) return null;

    const key = await this.findSigningKey(keyId);
    if (!key) return null;

    let publicKey;
    try {
      publicKey = createPublicKey({ key: key as never, format: "jwk" });
    } catch {
      return null;
    }

    // RS256 must use a cryptographically adequate RSA key. Accepting legacy
    // 1024-bit keys would make a correctly signed token materially weaker.
    if (publicKey.asymmetricKeyType !== "rsa" ||
        (publicKey.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) return null;

    const signingInput = Buffer.from(encodedHeader + "." + encodedClaims, "ascii");
    if (!verifySignature("RSA-SHA256", signingInput, publicKey, signature)) return null;

    const issuer = ownValue(claims, "iss");
    const audience = ownValue(claims, "aud");
    const expiration = ownValue(claims, "exp");
    const notBefore = ownValue(claims, "nbf");
    const issuedAt = ownValue(claims, "iat");
    const authorizedParty = ownValue(claims, "azp");

    if (issuer !== this.options.issuer ||
        !isAudienceMatch(audience, this.options.audience) ||
        typeof expiration !== "number" ||
        !Number.isSafeInteger(expiration) ||
        typeof issuedAt !== "number" ||
        !Number.isSafeInteger(issuedAt) ||
        expiration <= issuedAt ||
        expiration - issuedAt > MAX_ACCESS_TOKEN_LIFETIME_SECONDS) return null;

    if ((Array.isArray(audience) && audience.length > 1 &&
         authorizedParty !== this.options.audience) ||
        (authorizedParty !== undefined && authorizedParty !== this.options.audience)) return null;

    const now = Math.floor(Date.now() / 1000);
    const tolerance = this.clockToleranceSeconds;
    if (issuedAt > now + tolerance || expiration <= now - tolerance) return null;
    if (notBefore !== undefined &&
        (typeof notBefore !== "number" || !Number.isSafeInteger(notBefore) || notBefore > now + tolerance)) return null;

    return claims;
  }

  private async findSigningKey(keyId: string): Promise<SigningJwk | null> {
    let keys = await this.getJwks(false);
    let matches = keys.filter((key) => key.kid === keyId);
    if (matches.length === 0) {
      keys = await this.getJwks(true);
      matches = keys.filter((key) => key.kid === keyId);
    }
    if (matches.length !== 1) return null;

    const key = matches[0];
    if (key.kty !== "RSA" ||
        typeof key.n !== "string" ||
        typeof key.e !== "string" ||
        (key.use !== undefined && key.use !== "sig") ||
        (key.alg !== undefined && key.alg !== "RS256") ||
        (key.key_ops !== undefined &&
          (!Array.isArray(key.key_ops) || !key.key_ops.includes("verify")))) return null;
    return key;
  }

  private async getJwks(forceRefresh: boolean): Promise<readonly SigningJwk[]> {
    if (!forceRefresh && this.cachedJwks && Date.now() < this.cachedJwksUntil) {
      return this.cachedJwks;
    }
    if (!forceRefresh && this.jwksRequest) return this.jwksRequest;

    const request = this.fetchJwks();
    this.jwksRequest = request;
    try {
      const keys = await request;
      this.cachedJwks = keys;
      this.cachedJwksUntil = Date.now() + this.jwksCacheTtlMs;
      return keys;
    } finally {
      if (this.jwksRequest === request) this.jwksRequest = null;
    }
  }

  private async fetchJwks(): Promise<readonly SigningJwk[]> {
    const response = await this.fetcher(this.options.jwksUri, {
      method: "GET",
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error("OIDC JWKS endpoint returned a non-success status.");

    const contentLength = response.headers.get("content-length");
    if (contentLength && Number(contentLength) > MAX_JWKS_BYTES) {
      throw new Error("OIDC JWKS response exceeds the configured size limit.");
    }
    const body = await response.text();
    if (Buffer.byteLength(body, "utf8") > MAX_JWKS_BYTES) {
      throw new Error("OIDC JWKS response exceeds the configured size limit.");
    }

    const document: unknown = JSON.parse(body);
    if (!isPlainRecord(document)) throw new Error("OIDC JWKS document is malformed.");
    const keys = ownValue(document, "keys");
    if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_JWKS_KEYS) {
      throw new Error("OIDC JWKS key set is malformed.");
    }

    const result: SigningJwk[] = [];
    for (const key of keys) {
      if (!isPlainRecord(key)) throw new Error("OIDC JWKS contains an invalid key.");
      const kid = ownValue(key, "kid");
      if (typeof kid !== "string" || kid.length === 0 || kid.length > 128) continue;
      result.push(key as SigningJwk);
    }
    if (result.length === 0) throw new Error("OIDC JWKS contains no usable signing keys.");
    return Object.freeze(result);
  }
}

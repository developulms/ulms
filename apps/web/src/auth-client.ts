type DiscoveryDocument = {
  issuer?: string;
  authorization_endpoint?: string;
  token_endpoint?: string;
  jwks_uri?: string;
};

type PendingAuthorization = {
  state: string;
  verifier: string;
  createdAt: number;
  nonce: string;
  issuer: string;
};

type JwtClaims = {
  iss?: string;
  aud?: string | string[];
  azp?: string;
  exp?: number;
  iat?: number;
  nbf?: number;
  nonce?: string;
};

type TokenResponse = {
  access_token?: unknown;
  id_token?: unknown;
  token_type?: unknown;
  expires_in?: unknown;
  error?: unknown;
  error_description?: unknown;
};

const PENDING_KEY = "ulms.oidc.pending";
const MAX_PENDING_AGE_MS = 10 * 60 * 1000;
let accessToken: string | null = null;
let expiresAt = 0;
let activeTenantId: string | null = null;
let discoveryPromise: Promise<DiscoveryDocument> | null = null;

function configuredIssuer(): string {
  const issuer = (import.meta.env.VITE_OIDC_ISSUER as string | undefined)?.trim();
  if (!issuer) throw new Error("ULMS sign-in is not configured. Set VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID.");
  const url = new URL(issuer);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("The identity provider must use a trusted HTTPS issuer URL.");
  }
  return issuer;
}

function clientId(): string {
  const value = (import.meta.env.VITE_OIDC_CLIENT_ID as string | undefined)?.trim();
  if (!value) throw new Error("ULMS sign-in is not configured. Set VITE_OIDC_CLIENT_ID.");
  return value;
}

function redirectUri(): string {
  const configured = (import.meta.env.VITE_OIDC_REDIRECT_URI as string | undefined)?.trim();
  const value = configured || window.location.origin + window.location.pathname;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("The OIDC redirect URI is invalid.");
  }
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
      url.username || url.password || url.hash) {
    throw new Error("The OIDC redirect URI must use HTTPS (or localhost during development).");
  }
  return url.toString();
}

function randomBase64Url(bytes = 32): string {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = "";
  data.forEach((value) => { binary += String.fromCharCode(value); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  let binary = "";
  new Uint8Array(digest).forEach((value) => { binary += String.fromCharCode(value); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function discovery(): Promise<DiscoveryDocument> {
  if (!discoveryPromise) {
    const issuer = configuredIssuer();
    discoveryPromise = fetch(issuer.replace(/\/$/, "") + "/.well-known/openid-configuration", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      redirect: "error"
    }).then(async (response) => {
      if (!response.ok) throw new Error("Unable to load identity-provider configuration.");
      const document = await response.json() as DiscoveryDocument;
      if (document.issuer !== issuer ||
          typeof document.authorization_endpoint !== "string" ||
          typeof document.token_endpoint !== "string" ||
          typeof document.jwks_uri !== "string") {
        throw new Error("Identity-provider discovery returned an invalid issuer or endpoint.");
      }
      for (const endpoint of [document.authorization_endpoint, document.token_endpoint, document.jwks_uri]) {
        const url = new URL(endpoint);
        if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) ||
            url.username || url.password || url.hash) {
          throw new Error("Identity-provider endpoints must use trusted HTTPS URLs.");
        }
      }
      return document;
    }).catch((error: unknown) => {
      discoveryPromise = null;
      throw error;
    });
  }
  return discoveryPromise;
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function verifyIdToken(idToken: string, provider: DiscoveryDocument, expected: {
  issuer: string;
  clientId: string;
  nonce: string;
}): Promise<void> {
  const parts = idToken.split(".");
  if (parts.length !== 3 || idToken.length > 16384) {
    throw new Error("The identity provider returned a malformed ID token.");
  }
  let header: { alg?: string; kid?: string };
  let claims: JwtClaims;
  let signature: ArrayBuffer;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0]))) as { alg?: string; kid?: string };
    claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1]))) as JwtClaims;
    const signatureBytes = decodeBase64Url(parts[2]);
    signature = new ArrayBuffer(signatureBytes.byteLength);
    new Uint8Array(signature).set(signatureBytes);
  } catch {
    throw new Error("The identity provider returned an unreadable ID token.");
  }
  if (!header || typeof header !== "object" || !claims || typeof claims !== "object" ||
      header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("The ID token uses an unsupported signing algorithm or has no key ID.");
  }
  const keyResponse = await fetch(provider.jwks_uri!, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    cache: "no-store",
    redirect: "error"
  });
  if (!keyResponse.ok) throw new Error("Unable to retrieve identity-provider signing keys.");
  const jwks = await keyResponse.json() as { keys?: Array<JsonWebKey & {
    kid?: string; alg?: string; use?: string; kty?: string; key_ops?: string[];
  }> };
  if (!jwks || typeof jwks !== "object" || !Array.isArray(jwks.keys)) {
    throw new Error("The identity provider returned an invalid signing-key set.");
  }
  const key = jwks.keys.find(candidate =>
    candidate.kid === header.kid && candidate.kty === "RSA" &&
    (!candidate.use || candidate.use === "sig") &&
    (!candidate.alg || candidate.alg === "RS256") &&
    (!candidate.key_ops || candidate.key_ops.includes("verify"))
  );
  if (!key) throw new Error("No matching identity-provider signing key was published for the ID token.");
  const publicKey = await crypto.subtle.importKey(
    "jwk", key, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const validSignature = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", publicKey, signature, new TextEncoder().encode(parts.slice(0, 2).join("."))
  );
  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const validAudienceShape = (typeof claims.aud === "string" && claims.aud.length > 0) ||
    (Array.isArray(claims.aud) && claims.aud.length > 0 && claims.aud.every(value => typeof value === "string" && value.length > 0));
  if (!validSignature || claims.iss !== expected.issuer || !validAudienceShape ||
      !audiences.includes(expected.clientId) ||
      (claims.azp !== undefined && claims.azp !== expected.clientId) ||
      typeof claims.exp !== "number" || !Number.isFinite(claims.exp) || claims.exp <= now ||
      typeof claims.iat !== "number" || !Number.isFinite(claims.iat) || claims.iat <= 0 || claims.iat > now + 60 ||
      (claims.nbf !== undefined && (typeof claims.nbf !== "number" || !Number.isFinite(claims.nbf) || claims.nbf > now)) ||
      claims.nonce !== expected.nonce) {
    throw new Error("The ID token failed signature, issuer, audience, time or nonce validation.");
  }
}

export function getAccessToken(): string | null {
  if (!accessToken || Date.now() >= expiresAt) {
    accessToken = null;
    expiresAt = 0;
    return null;
  }
  return accessToken;
}

export function clearSession(): void {
  accessToken = null;
  expiresAt = 0;
  activeTenantId = null;
}

export function getActiveTenantId(): string | null {
  return activeTenantId;
}

export function setActiveTenantId(tenantId: string | null): void {
  if (tenantId !== null && (tenantId.length === 0 || tenantId.length > 128 || tenantId.trim() !== tenantId)) {
    throw new Error("Invalid tenant selection.");
  }
  activeTenantId = tenantId;
}

export async function beginSignIn(): Promise<void> {
  const issuer = configuredIssuer();
  const id = clientId();
  const provider = await discovery();
  const verifier = randomBase64Url(48);
  const state = randomBase64Url(32);
  const nonce = randomBase64Url(32);
  const challenge = await challengeFor(verifier);
  const pending: PendingAuthorization = { state, verifier, nonce, issuer, createdAt: Date.now() };
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));

  const authorization = new URL(provider.authorization_endpoint!);
  authorization.searchParams.set("client_id", id);
  authorization.searchParams.set("redirect_uri", redirectUri());
  authorization.searchParams.set("response_type", "code");
  authorization.searchParams.set("scope", (import.meta.env.VITE_OIDC_SCOPE as string | undefined)?.trim() || "openid profile email");
  authorization.searchParams.set("state", state);
  authorization.searchParams.set("nonce", nonce);
  authorization.searchParams.set("code_challenge", challenge);
  authorization.searchParams.set("code_challenge_method", "S256");
  authorization.searchParams.set("prompt", "select_account");
  // The issuer is validated against discovery and any authorization-response issuer.
  authorization.searchParams.set("response_mode", "query");
  if (new URL(provider.authorization_endpoint!).origin !== new URL(issuer).origin) {
    // Cross-origin identity-provider endpoints are allowed only over HTTPS.
    if (new URL(provider.authorization_endpoint!).protocol !== "https:") {
      sessionStorage.removeItem(PENDING_KEY);
      throw new Error("Identity-provider authorization endpoint must use HTTPS.");
    }
  }
  window.location.assign(authorization.toString());
}

export async function completeSignIn(search: string): Promise<boolean> {
  const params = new URLSearchParams(search);
  const code = params.get("code");
  const returnedState = params.get("state");
  const providerError = params.get("error");
  if (!code && !providerError) return false;

  const rawPending = sessionStorage.getItem(PENDING_KEY);
  sessionStorage.removeItem(PENDING_KEY);
  window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
  if (providerError) {
    throw new Error(params.get("error_description") || "The identity provider did not complete sign-in.");
  }
  if (!code || !returnedState || !rawPending) throw new Error("The sign-in response is incomplete. Please try again.");
  let pending: PendingAuthorization;
  try {
    pending = JSON.parse(rawPending) as PendingAuthorization;
  } catch {
    throw new Error("The sign-in request could not be verified. Please try again.");
  }
  if (!pending || typeof pending !== "object" || typeof pending.state !== "string" || typeof pending.verifier !== "string" ||
      pending.verifier.length < 43 || pending.verifier.length > 128 ||
      typeof pending.nonce !== "string" || pending.nonce.length < 32 || pending.nonce.length > 128 ||
      pending.issuer !== configuredIssuer() ||
      !Number.isSafeInteger(pending.createdAt) || pending.state !== returnedState ||
      Date.now() - pending.createdAt < 0 || Date.now() - pending.createdAt > MAX_PENDING_AGE_MS) {
    throw new Error("The sign-in request expired or failed state validation. Please try again.");
  }

  const issuer = configuredIssuer();
  const provider = await discovery();
  const responseIssuer = params.get("iss");
  if (responseIssuer && responseIssuer !== issuer) {
    throw new Error("The authorization response came from an unexpected identity provider.");
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId(),
    code,
    redirect_uri: redirectUri(),
    code_verifier: pending.verifier
  });
  const response = await fetch(provider.token_endpoint!, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
    credentials: "omit",
    cache: "no-store",
    redirect: "error"
  });
  const token = await response.json() as TokenResponse;
  if (!response.ok || token.error) {
    throw new Error(typeof token.error_description === "string" ? token.error_description : "The identity provider rejected the authorization code.");
  }
  if (typeof token.access_token !== "string" || token.access_token.length === 0 ||
      token.access_token.length > 8192 || token.token_type !== "Bearer" ||
      typeof token.id_token !== "string" || token.id_token.length === 0 ||
      typeof token.expires_in !== "number" || !Number.isSafeInteger(token.expires_in) ||
      token.expires_in < 1 || token.expires_in > 3600) {
    throw new Error("The identity provider returned an unsupported access-token response.");
  }
  await verifyIdToken(token.id_token, provider, { issuer, clientId: clientId(), nonce: pending.nonce });
  accessToken = token.access_token;
  expiresAt = Date.now() + token.expires_in * 1000;
  return true;
}

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, createSign } = require("node:crypto");
const { OidcCredentialResolver } = require("../dist/authentication/oidc-credential-resolver");

const issuer = "https://identity.example.edu";
const audience = "ulms-api";
const jwksUri = "https://identity.example.edu/.well-known/jwks.json";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const exported = publicKey.export({ format: "jwk" });
const jwk = { ...exported, kid: "ulms-key-1", use: "sig", alg: "RS256", key_ops: ["verify"] };

function makeToken(claimOverrides = {}, key = privateKey, keyId = "ulms-key-1", algorithm = "RS256") {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: algorithm, typ: "JWT", kid: keyId })).toString("base64url");
  const claims = Buffer.from(JSON.stringify({
    iss: issuer,
    aud: audience,
    sub: "user-1",
    jti: "token-1",
    iat: now,
    auth_time: now,
    exp: now + 120,
    amr: ["pwd", "mfa"],
    acr: "urn:ulms:aal2",
    ...claimOverrides
  })).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(header + "." + claims);
  signer.end();
  const signature = signer.sign(key).toString("base64url");
  return header + "." + claims + "." + signature;
}

function createResolver(directory = {
  isConfigured: () => true,
  isTokenRevoked: async () => false,
  resolve: async (subjectId, tenantHint, mfaVerified) => ({
    subjectId,
    tenantIds: ["university-a", "university-b"],
    ...(tenantHint ? {
      activeTenantId: tenantHint,
      roles: tenantHint === "university-b" ? ["lecturer"] : ["student"],
      permissions: tenantHint === "university-b" ? ["academic.course.read"] : ["learning.content.read"]
    } : {}),
    mfaVerified
  })
}) {
  let fetchCount = 0;
  const fetcher = async (_url, options) => {
    assert.equal(options.redirect, "error");
    fetchCount += 1;
    return {
      ok: true,
      headers: { get: () => String(JSON.stringify({ keys: [jwk] }).length) },
      text: async () => JSON.stringify({ keys: [jwk] })
    };
  };
  const resolver = new OidcCredentialResolver({
    issuer,
    audience,
    jwksUri,
    fetcher,
    jwksCacheTtlMs: 60_000
  }, directory);
  return { resolver, getFetchCount: () => fetchCount };
}

test("OIDC resolver verifies RS256 and resolves tenant-scoped entitlements from the directory", async () => {
  let directoryArgs;
  const directory = {
    isConfigured: () => true,
    isTokenRevoked: async () => false,
    resolve: async (...args) => {
      directoryArgs = args;
      return {
        subjectId: args[0],
        tenantIds: ["university-a", "university-b"],
        activeTenantId: args[1],
        roles: ["lecturer"],
        permissions: ["academic.course.read"],
        mfaVerified: args[2]
      };
    }
  };
  const { resolver } = createResolver(directory);
  const verifiedAuthTime = Math.floor(Date.now() / 1000);
  const principal = await resolver.resolve(makeToken({ auth_time: verifiedAuthTime }), "university-b");
  assert.equal(principal.subjectId, "user-1");
  assert.equal(principal.activeTenantId, "university-b");
  assert.deepEqual(principal.permissions, ["academic.course.read"]);
  assert.equal(principal.mfaVerified, true);
  assert.deepEqual(principal.authenticationContext, {
    acr: "urn:ulms:aal2",
    amr: ["pwd", "mfa"],
    authTime: verifiedAuthTime
  });
  assert.equal(Object.isFrozen(principal.authenticationContext), true);
  assert.equal(Object.isFrozen(principal.authenticationContext.amr), true);
  assert.deepEqual(directoryArgs, ["user-1", "university-b", true]);
});

test("OIDC resolver rejects expired tokens and issuer/audience mismatches", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  assert.equal(await resolver.resolve(makeToken({ exp: now - 120 })), null);
  assert.equal(await resolver.resolve(makeToken({ iss: "https://attacker.example" })), null);
  assert.equal(await resolver.resolve(makeToken({ aud: "another-api" })), null);
});

test("OIDC resolver requires safe integer iat/exp and caps access-token lifetime at one hour", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  assert.equal(await resolver.resolve(makeToken({ iat: undefined })), null);
  assert.equal(await resolver.resolve(makeToken({ iat: now + 600 })), null);
  assert.equal(await resolver.resolve(makeToken({ iat: now + 0.5 })), null);
  assert.ok(await resolver.resolve(makeToken({ iat: now, exp: now + 3600 })));
  assert.equal(await resolver.resolve(makeToken({ iat: now, exp: now + 3601 })), null);
  assert.equal(await resolver.resolve(makeToken({ exp: now + 0.5 })), null);
  assert.equal(await resolver.resolve(makeToken({ exp: now - 10, iat: now })), null);
  assert.equal(await resolver.resolve(makeToken({ nbf: now + 0.5 })), null);
});

test("OIDC resolver does not treat malformed auth_time as a verified MFA event", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  const principal = await resolver.resolve(makeToken({ auth_time: now + 0.5 }), "university-a");
  assert.equal(principal.mfaVerified, false);
});

test("OIDC resolver rejects revoked token identifiers before resolving tenant membership", async () => {
  let membershipLookups = 0;
  const directory = {
    isConfigured: () => true,
    isTokenRevoked: async (tokenId, subjectId) => tokenId === "token-1" && subjectId === "user-1",
    resolve: async () => { membershipLookups += 1; return null; }
  };
  const { resolver } = createResolver(directory);
  assert.equal(await resolver.resolve(makeToken(), "university-a"), null);
  assert.equal(membershipLookups, 0);
});

test("OIDC resolver requires a bounded token identifier for revocation", async () => {
  const { resolver } = createResolver();
  assert.equal(await resolver.resolve(makeToken({ jti: undefined })), null);
  assert.equal(await resolver.resolve(makeToken({ jti: " " })), null);
  assert.equal(await resolver.resolve(makeToken({ jti: "x".repeat(129) })), null);
});

test("OIDC resolver rejects RSA signing keys weaker than 2048 bits", async () => {
  // Supply a structurally valid 1024-bit JWK without generating or retaining
  // a cryptographically weak private key in the test suite.
  const weakJwk = {
    kty: "RSA",
    n: Buffer.concat([Buffer.from([0x80]), Buffer.alloc(127, 0xff)]).toString("base64url"),
    e: "AQAB",
    kid: "weak-key",
    use: "sig",
    alg: "RS256",
    key_ops: ["verify"]
  };
  const weakResolver = new OidcCredentialResolver({
    issuer,
    audience,
    jwksUri,
    fetcher: async () => ({
      ok: true,
      headers: { get: () => null },
      text: async () => JSON.stringify({ keys: [weakJwk] })
    })
  }, {
    isConfigured: () => true,
    isTokenRevoked: async () => false,
    resolve: async () => ({ subjectId: "user-1", tenantIds: ["university-a"] })
  });
  assert.equal(await weakResolver.resolve(makeToken({}, privateKey, "weak-key")), null);
});

test("OIDC resolver enforces authorized-party binding when azp is present or required", async () => {
  const { resolver } = createResolver();
  assert.equal(await resolver.resolve(makeToken({ aud: [audience, "another-api"] })), null);
  assert.equal(await resolver.resolve(makeToken({ aud: [audience, "another-api"], azp: "another-client" })), null);
  assert.ok(await resolver.resolve(makeToken({ aud: [audience, "another-api"], azp: audience })));
  assert.equal(await resolver.resolve(makeToken({ azp: "another-client" })), null);
});

test("OIDC resolver rejects unsupported algorithms and invalid signatures", async () => {
  const { resolver } = createResolver();
  assert.equal(await resolver.resolve(makeToken({}, privateKey, "ulms-key-1", "HS256")), null);
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  assert.equal(await resolver.resolve(makeToken({}, other.privateKey)), null);
});

test("OIDC resolver rejects unknown signing keys and malformed credentials", async () => {
  const { resolver } = createResolver();
  assert.equal(await resolver.resolve(makeToken({}, privateKey, "unknown-key")), null);
  assert.equal(await resolver.resolve("not.a.jwt"), null);
  assert.equal(await resolver.resolve("x".repeat(9000)), null);
});

test("OIDC resolver fails closed when the identity directory is not configured", async () => {
  const { resolver, getFetchCount } = createResolver({
    isConfigured: () => false,
    resolve: async () => null
  });
  assert.equal(resolver.isConfigured(), false);
  assert.equal(await resolver.resolve(makeToken()), null);
  assert.equal(getFetchCount(), 0);
});

test("OIDC resolver caches the JWKS response for repeated valid credentials", async () => {
  const { resolver, getFetchCount } = createResolver();
  assert.ok(await resolver.resolve(makeToken(), "university-a"));
  assert.ok(await resolver.resolve(makeToken(), "university-b"));
  assert.equal(getFetchCount(), 1);
});

test("OIDC resolver does not infer MFA from a single authentication method", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  for (const amr of ["otp", "hwk", "webauthn", "fido", "swk", ["pwd", "otp"]]) {
    const principal = await resolver.resolve(makeToken({ amr, auth_time: now }), "university-a");
    assert.equal(principal.mfaVerified, false, String(amr));
  }
  const explicitMfa = await resolver.resolve(makeToken({ amr: ["pwd", "mfa"], auth_time: now }), "university-a");
  assert.equal(explicitMfa.mfaVerified, true);
});

test("OIDC resolver marks MFA verified only when the signed auth_time is fresh", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  const fresh = await resolver.resolve(makeToken({ auth_time: now }), "university-a");
  const stale = await resolver.resolve(makeToken({ auth_time: now - 600 }), "university-a");
  const missing = await resolver.resolve(makeToken({ auth_time: undefined }), "university-a");
  assert.equal(fresh.mfaVerified, true);
  assert.equal(stale.mfaVerified, false);
  assert.equal(missing.mfaVerified, false);
});

test("OIDC resolver retains only bounded, verified step-up claim values", async () => {
  const { resolver } = createResolver();
  const now = Math.floor(Date.now() / 1000);
  const principal = await resolver.resolve(makeToken({
    acr: "urn:ulms:aal2",
    amr: ["mfa", "pwd"],
    auth_time: now
  }), "university-a");
  assert.deepEqual(principal.authenticationContext, {
    acr: "urn:ulms:aal2",
    amr: ["mfa", "pwd"],
    authTime: now
  });
  const malformed = await resolver.resolve(makeToken({
    acr: "  " + "x".repeat(300),
    amr: ["mfa", 42],
    auth_time: now
  }), "university-a");
  assert.deepEqual(malformed.authenticationContext, { authTime: now });
  assert.equal(malformed.mfaVerified, false);
  const scalarAmr = await resolver.resolve(makeToken({ amr: "mfa", auth_time: now }), "university-a");
  assert.equal(scalarAmr.mfaVerified, false);
});

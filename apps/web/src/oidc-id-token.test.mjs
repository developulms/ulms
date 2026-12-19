import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import { webcrypto } from "node:crypto";

const testCrypto = {
  subtle: {
    importKey: (...args) => webcrypto.subtle.importKey(...args),
    verify: (algorithm, key, signature, data) =>
      webcrypto.subtle.verify(algorithm, key, Buffer.from(signature), Buffer.from(data))
  }
};
import { verifyIdToken } from "./oidc-id-token.mjs";

const issuer = "https://identity.example.test";
const clientId = "ulms-web";
const nonce = "nonce-value-for-this-authorization-transaction";
const now = Math.floor(Date.now() / 1000);
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicExponent: 65537
});
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-key", alg: "RS256", use: "sig", key_ops: ["verify"] };
const fetcher = async () => ({ ok: true, json: async () => ({ keys: [jwk] }) });
const provider = { jwks_uri: "https://identity.example.test/.well-known/jwks.json" };
const expected = { issuer, clientId, nonce };

function base64url(value) {
  return Buffer.from(value).toString("base64url");
}
function sign(claimOverrides = {}, headerOverrides = {}) {
  const header = { alg: "RS256", typ: "JWT", kid: "test-key", ...headerOverrides };
  const claims = {
    iss: issuer, aud: clientId, sub: "subject-123", exp: now + 300,
    iat: now, nonce, ...claimOverrides
  };
  const encoded = base64url(JSON.stringify(header)) + "." + base64url(JSON.stringify(claims));
  const signer = createSign("RSA-SHA256");
  signer.update(encoded);
  signer.end();
  return encoded + "." + signer.sign(privateKey).toString("base64url");
}

test("accepts a correctly signed token with matching issuer, audience, time and nonce", async () => {
  await verifyIdToken(sign(), provider, expected, fetcher, testCrypto);
});

test("rejects a tampered ID-token signature", async () => {
  const token = sign();
  const parts = token.split('.');
  const signature = parts[2];
  const tamperedSignature = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);
  const tampered = [...parts.slice(0, 2), tamperedSignature].join('.');
  await assert.rejects(verifyIdToken(tampered, provider, expected, fetcher, testCrypto), /signature|validation/i);
});

test("rejects wrong issuer, audience, nonce and expired claims", async () => {
  for (const claims of [
    { iss: "https://attacker.example" },
    { aud: "another-client" },
    { nonce: "another-transaction" },
    { exp: now - 1 }
  ]) {
    await assert.rejects(verifyIdToken(sign(claims), provider, expected, fetcher, testCrypto), /validation/i);
  }
});

test("requires authorized party for multiple audiences and rejects mismatches", async () => {
  await assert.rejects(
    verifyIdToken(sign({ aud: [clientId, "another-client"] }), provider, expected, fetcher, testCrypto),
    /validation/i
  );
  await assert.rejects(
    verifyIdToken(sign({ aud: [clientId, "another-client"], azp: "another-client" }), provider, expected, fetcher, testCrypto),
    /validation/i
  );
  await verifyIdToken(sign({ aud: [clientId, "another-client"], azp: clientId }), provider, expected, fetcher, testCrypto);
});

test("rejects a mismatched authorized party even with a single audience", async () => {
  await assert.rejects(
    verifyIdToken(sign({ azp: "another-client" }), provider, expected, fetcher, testCrypto),
    /validation/i
  );
});

test("rejects malformed or future issued-at and not-before claims", async () => {
  for (const claims of [
    { iat: "not-a-number" },
    { iat: now + 300 },
    { iat: 0 },
    { nbf: "not-a-number" },
    { nbf: now + 300 }
  ]) {
    await assert.rejects(verifyIdToken(sign(claims), provider, expected, fetcher, testCrypto), /validation/i);
  }
});

test("rejects unsupported algorithms and unknown signing keys", async () => {
  await assert.rejects(
    verifyIdToken(sign({}, { alg: "none" }), provider, expected, fetcher, testCrypto),
    /unsupported signing algorithm/i
  );
  await assert.rejects(
    verifyIdToken(sign(), provider, expected, async () => ({ ok: true, json: async () => ({ keys: [] }) }), testCrypto),
    /invalid signing-key set/i
  );
});

test("fails closed when the JWKS endpoint is unavailable", async () => {
  await assert.rejects(
    verifyIdToken(sign(), provider, expected, async () => ({ ok: false, json: async () => ({}) }), testCrypto),
    /Unable to retrieve/i
  );
});

 
test("rejects unsupported critical JOSE extensions", async () => {
  await assert.rejects(verifyIdToken(sign({}, { crit: ["example"] }), provider, expected, fetcher, testCrypto), /unsupported signing algorithm/i);
  await assert.rejects(verifyIdToken(sign({}, { b64: false }), provider, expected, fetcher, testCrypto), /unsupported signing algorithm/i);
});

test("rejects ambiguous duplicate key IDs", async () => {
  const duplicateKeys = async () => ({ ok: true, json: async () => ({ keys: [jwk, jwk] }) });
  await assert.rejects(verifyIdToken(sign(), provider, expected, duplicateKeys, testCrypto), /ambiguous signing-key set/i);
});

test("rejects RSA keys below 2048 bits and public JWKS entries containing private parameters", async () => {
  const { publicKey: weakPublicKey } = generateKeyPairSync("rsa", { modulusLength: 1024, publicExponent: 65537 });
  const weakJwk = { ...weakPublicKey.export({ format: "jwk" }), kid: "test-key", alg: "RS256", use: "sig", key_ops: ["verify"] };
  const weakFetcher = async () => ({ ok: true, json: async () => ({ keys: [weakJwk] }) });
  await assert.rejects(verifyIdToken(sign(), provider, expected, weakFetcher, testCrypto), /invalid signing key/i);
  const privateJwkFetcher = async () => ({ ok: true, json: async () => ({ keys: [{ ...jwk, d: "private-material" }] }) });
  await assert.rejects(verifyIdToken(sign(), provider, expected, privateJwkFetcher, testCrypto), /invalid signing key/i);
});

test("requires a non-empty subject claim", async () => {
  await assert.rejects(verifyIdToken(sign({ sub: "" }), provider, expected, fetcher, testCrypto), /validation/i);
});

 
test("fails closed when issuer, client ID or nonce expectations are missing", async () => {
  await assert.rejects(verifyIdToken(sign(), provider, undefined, fetcher, testCrypto), /malformed ID token/i);
  await assert.rejects(verifyIdToken(sign(), provider, { ...expected, issuer: "" }, fetcher, testCrypto), /malformed ID token/i);
  await assert.rejects(verifyIdToken(sign(), provider, { ...expected, clientId: "" }, fetcher, testCrypto), /malformed ID token/i);
  await assert.rejects(verifyIdToken(sign(), provider, { ...expected, nonce: "" }, fetcher, testCrypto), /malformed ID token/i);
});

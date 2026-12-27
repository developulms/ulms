const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, sign } = require("node:crypto");
const { createDeviceProofChallenge, verifyDeviceProofOfPossession } = require("../dist/offline/device-proof-of-possession");

function fixture(now = 1_800_000_000_000) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const challenge = createDeviceProofChallenge({
    tenantId: "tenant-a", subjectId: "student-1", deviceId: "device-1", now
  });
  const message = [
    "ULMS-DEVICE-PROOF-V1", challenge.challengeId, challenge.tenantId,
    challenge.subjectId, challenge.deviceId, challenge.nonce,
    String(challenge.issuedAt), String(challenge.expiresAt)
  ].join("\n");
  const signature = sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64url");
  return { challenge, publicKeyPem: publicKey.export({ type: "spki", format: "pem" }), signature, now };
}

test("creates a frozen challenge with a bounded lifetime and identity binding", () => {
  const value = createDeviceProofChallenge({
    tenantId: "tenant-a", subjectId: "student-1", deviceId: "device-1", now: 1000
  });
  assert.equal(value.tenantId, "tenant-a");
  assert.equal(value.expiresAt - value.issuedAt, 120000);
  assert.equal(value.nonce.length, 43);
  assert.equal(Object.isFrozen(value), true);
  assert.throws(() => createDeviceProofChallenge({
    tenantId: "../other", subjectId: "student-1", deviceId: "device-1", now: 1000
  }), TypeError);
  assert.throws(() => createDeviceProofChallenge({
    tenantId: "tenant-a", subjectId: "student-1", deviceId: "device-1", now: 1000, ttlMs: 600000
  }), TypeError);
});

test("verifies Ed25519 proof bound to tenant, subject, device and challenge", () => {
  const value = fixture();
  assert.deepEqual(verifyDeviceProofOfPossession({
    challenge: value.challenge, expectedTenantId: "tenant-a",
    expectedSubjectId: "student-1", expectedDeviceId: "device-1",
    publicKeyPem: value.publicKeyPem, signature: value.signature, now: value.now + 1
  }), { allowed: true, code: "DEVICE_PROOF_VERIFIED" });
});

test("rejects cross-tenant, cross-subject and cross-device challenge reuse", () => {
  const value = fixture();
  for (const change of [
    { expectedTenantId: "tenant-b" },
    { expectedSubjectId: "student-2" },
    { expectedDeviceId: "device-2" }
  ]) {
    const input = {
      challenge: value.challenge, expectedTenantId: "tenant-a",
      expectedSubjectId: "student-1", expectedDeviceId: "device-1",
      publicKeyPem: value.publicKeyPem, signature: value.signature, now: value.now + 1,
      ...change
    };
    assert.equal(verifyDeviceProofOfPossession(input).code, "DEVICE_CHALLENGE_BINDING_MISMATCH");
  }
});

test("rejects expired, malformed and tampered proofs", () => {
  const value = fixture();
  const common = {
    challenge: value.challenge, expectedTenantId: "tenant-a",
    expectedSubjectId: "student-1", expectedDeviceId: "device-1",
    publicKeyPem: value.publicKeyPem, signature: value.signature
  };
  assert.equal(verifyDeviceProofOfPossession({ ...common, now: value.challenge.expiresAt }).code,
    "DEVICE_CHALLENGE_EXPIRED_OR_INVALID_TIME");
  assert.equal(verifyDeviceProofOfPossession({ ...common, signature: "invalid", now: value.now + 1 }).code,
    "DEVICE_PROOF_FORMAT_INVALID");
  assert.equal(verifyDeviceProofOfPossession({ ...common, signature: Buffer.alloc(64).toString("base64url"), now: value.now + 1 }).code,
    "DEVICE_PROOF_INVALID");
});

test("rejects non-Ed25519 public keys", () => {
  const value = fixture();
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  assert.equal(verifyDeviceProofOfPossession({
    challenge: value.challenge, expectedTenantId: "tenant-a",
    expectedSubjectId: "student-1", expectedDeviceId: "device-1",
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    signature: value.signature, now: value.now + 1
  }).code, "DEVICE_PUBLIC_KEY_ALGORITHM_UNSUPPORTED");
});


test("rejects Proxy-backed, revoked and accessor-backed challenge creation inputs before reading claims",()=>{
 let invoked=false;
 const hostile=new Proxy({tenantId:"tenant-a",subjectId:"student-1",deviceId:"device-1",now:1000},{
  get(){invoked=true;throw new Error("proof input getter trap");},
  ownKeys(){invoked=true;throw new Error("proof input keys trap");}
 });
 assert.throws(()=>createDeviceProofChallenge(hostile),TypeError);
 assert.equal(invoked,false);
 const revoked=Proxy.revocable({tenantId:"tenant-a",subjectId:"student-1",deviceId:"device-1",now:1000},{});
 revoked.revoke();
 assert.throws(()=>createDeviceProofChallenge(revoked.proxy),TypeError);
 const accessor={tenantId:"tenant-a",subjectId:"student-1",deviceId:"device-1",now:1000};
 Object.defineProperty(accessor,"tenantId",{enumerable:true,get(){invoked=true;throw new Error("tenant getter");}});
 assert.throws(()=>createDeviceProofChallenge(accessor),TypeError);
 assert.equal(invoked,false);
});

test("fails closed on Proxy-backed and revoked proof envelopes and challenge records",()=>{
 const value=fixture();
 const common={
  challenge:value.challenge,expectedTenantId:"tenant-a",expectedSubjectId:"student-1",
  expectedDeviceId:"device-1",publicKeyPem:value.publicKeyPem,signature:value.signature,now:value.now+1
 };
 let invoked=false;
 const hostile=new Proxy(common,{get(){invoked=true;throw new Error("verification input trap");}});
 assert.equal(verifyDeviceProofOfPossession(hostile).code,"DEVICE_PROOF_INPUT_INVALID");
 assert.equal(invoked,false);
 const revoked=Proxy.revocable(common,{});revoked.revoke();
 assert.equal(verifyDeviceProofOfPossession(revoked.proxy).code,"DEVICE_PROOF_INPUT_INVALID");
 const hostileChallenge=new Proxy(value.challenge,{get(){invoked=true;throw new Error("challenge trap");}});
 assert.equal(verifyDeviceProofOfPossession({...common,challenge:hostileChallenge}).code,"DEVICE_CHALLENGE_INVALID");
 const revokedChallenge=Proxy.revocable(value.challenge,{});revokedChallenge.revoke();
 assert.equal(verifyDeviceProofOfPossession({...common,challenge:revokedChallenge.proxy}).code,"DEVICE_CHALLENGE_INVALID");
 assert.equal(invoked,false);
});

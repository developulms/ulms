const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, sign } = require("node:crypto");
const {
  MongoSystemWorkerCredentialVerifier,
  systemWorkerVerifierOptionsFromEnvironment
} = require("../dist/system-workers/mongo-system-worker-credential-verifier");

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = publicKey.export({ format: "jwk" });
const now = Math.floor(Date.now() / 1000);
const options = {
  issuer: "https://workers.ulms.example",
  audience: "ulms-system-worker",
  jwksUri: "https://workers.ulms.example/.well-known/jwks.json",
  fetcher: async () => new Response(JSON.stringify({
    keys: [{ ...jwk, kid: "worker-key-1", use: "sig", alg: "RS256" }]
  }), { status: 200, headers: { "content-type": "application/json" } })
};

function credential(overrides = {}) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "worker-key-1" })).toString("base64url");
  const claims = Buffer.from(JSON.stringify({
    iss: options.issuer,
    aud: options.audience,
    sub: "outbox-dispatcher-1",
    jti: "credential-2026-001",
    correlation_id: "dispatch-2026-001",
    iat: now,
    exp: now + 300,
    ...overrides
  })).toString("base64url");
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function fakeMongo({ revoked = false, assignment = {
  _id: "outbox-dispatcher-1", enabled: true, permissions: ["outbox.dispatch", "audit.write"]
} } = {}) {
  const queries = [];
  return {
    queries,
    mongo: {
      isConnected: true,
      db: {
        collection(name) {
          return {
            findOne: async (query) => {
              queries.push({ name, query });
              if (name === "platform_system_worker_revocations") return revoked ? { _id: query._id } : null;
              return assignment;
            }
          };
        }
      }
    }
  };
}

test("worker verifier options require complete HTTPS issuer, audience and JWKS configuration", () => {
  assert.equal(systemWorkerVerifierOptionsFromEnvironment({}), null);
  assert.equal(systemWorkerVerifierOptionsFromEnvironment({
    SYSTEM_WORKER_ISSUER: "http://workers.example",
    SYSTEM_WORKER_AUDIENCE: "ulms-system-worker",
    SYSTEM_WORKER_JWKS_URI: "https://workers.example/keys"
  }), null);
  assert.deepEqual(systemWorkerVerifierOptionsFromEnvironment({
    SYSTEM_WORKER_ISSUER: options.issuer,
    SYSTEM_WORKER_AUDIENCE: options.audience,
    SYSTEM_WORKER_JWKS_URI: options.jwksUri
  }), {
    issuer: options.issuer,
    audience: options.audience,
    jwksUri: options.jwksUri
  });
});

test("verifies RS256 credential and obtains permissions only from the worker registry", async () => {
  const fake = fakeMongo();
  const verifier = new MongoSystemWorkerCredentialVerifier(options, fake.mongo);
  const identity = await verifier.verify(credential());
  assert.deepEqual(identity, {
    workerId: "outbox-dispatcher-1",
    audience: "ulms-system-worker",
    correlationId: "dispatch-2026-001",
    issuedAt: now * 1000,
    expiresAt: (now + 300) * 1000,
    permissions: ["outbox.dispatch", "audit.write"]
  });
  assert.equal(Object.isFrozen(identity), true);
  assert.equal(Object.isFrozen(identity.permissions), true);
  assert.equal(fake.queries.some(x => x.name === "platform_system_workers"), true);
});

test("rejects revoked credentials and disabled or missing worker assignments", async () => {
  const revoked = fakeMongo({ revoked: true });
  assert.equal(await new MongoSystemWorkerCredentialVerifier(options, revoked.mongo).verify(credential()), null);
  const disabled = fakeMongo({ assignment: { _id: "outbox-dispatcher-1", enabled: false, permissions: ["audit.write"] } });
  assert.equal(await new MongoSystemWorkerCredentialVerifier(options, disabled.mongo).verify(credential()), null);
  const missing = fakeMongo({ assignment: null });
  assert.equal(await new MongoSystemWorkerCredentialVerifier(options, missing.mongo).verify(credential()), null);
});

test("rejects invalid signatures, issuer, audience, expiry and excessive token lifetime", async () => {
  const verifier = new MongoSystemWorkerCredentialVerifier(options, fakeMongo().mongo);
  const valid = credential();
  assert.equal(await verifier.verify(valid.slice(0, -2) + "aa"), null);
  assert.equal(await verifier.verify(credential({ iss: "https://attacker.example" })), null);
  assert.equal(await verifier.verify(credential({ aud: "another-service" })), null);
  assert.equal(await verifier.verify(credential({ exp: now - 10 })), null);
  assert.equal(await verifier.verify(credential({ exp: now + 3600 })), null);
  assert.equal(await verifier.verify(credential({ iat: now + 600 })), null);
});

test("ignores token permission claims and rejects malformed server-side permission assignments", async () => {
  const fake = fakeMongo();
  const verifier = new MongoSystemWorkerCredentialVerifier(options, fake.mongo);
  const identity = await verifier.verify(credential({ permissions: ["platform.admin"] }));
  assert.deepEqual(identity.permissions, ["outbox.dispatch", "audit.write"]);
  const malformed = fakeMongo({ assignment: {
    _id: "outbox-dispatcher-1", enabled: true, permissions: ["audit.write", "audit.write"]
  } });
  assert.equal(await new MongoSystemWorkerCredentialVerifier(options, malformed.mongo).verify(credential()), null);
});

test("fails closed when MongoDB is unavailable or JWKS retrieval fails", async () => {
  const disconnected = fakeMongo();
  disconnected.mongo.isConnected = false;
  assert.equal(await new MongoSystemWorkerCredentialVerifier(options, disconnected.mongo).verify(credential()), null);
  const failingOptions = { ...options, fetcher: async () => new Response("unavailable", { status: 503 }) };
  assert.equal(await new MongoSystemWorkerCredentialVerifier(failingOptions, fakeMongo().mongo).verify(credential()), null);
});

test("JWKS response bodies are bounded while streaming and oversized streams are canceled", async () => {
  let canceled = false;
  const oversized = new Uint8Array(65_537);
  const boundedOptions = {
    ...options,
    fetcher: async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(oversized);
        controller.close();
      },
      cancel() {
        canceled = true;
      }
    }), { status: 200 })
  };
  const verifier = new MongoSystemWorkerCredentialVerifier(boundedOptions, fakeMongo().mongo);
  assert.equal(await verifier.verify(credential()), null);
  assert.equal(canceled, true);
});

test("JWKS rejects an oversized declared content length before reading the body", async () => {
  let canceled = false;
  const boundedOptions = {
    ...options,
    fetcher: async () => new Response(new ReadableStream({
      cancel() {
        canceled = true;
      }
    }), {
      status: 200,
      headers: { "content-length": "65537" }
    })
  };
  const verifier = new MongoSystemWorkerCredentialVerifier(boundedOptions, fakeMongo().mongo);
  assert.equal(await verifier.verify(credential()), null);
  assert.equal(canceled, true);
});

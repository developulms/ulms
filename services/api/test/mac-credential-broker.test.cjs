const test = require("node:test");
const assert = require("node:assert/strict");
const { MacCredentialBroker, UnconfiguredMacSecretResolver } = require("../dist/mac/mac-credential-broker");

const scope = Object.freeze({
  tenantId: "tenant-123",
  providerId: "aws",
  accountId: "account-01",
  environment: "staging",
  permission: "deployment.provision"
});
const reference = "vault://ulms/tenants/tenant-123/providers/aws/account-01/staging/deploy-token";

test("resolves only a credential reference matching the complete requested scope", async () => {
  const bytes = new Uint8Array([115, 101, 99, 114, 101, 116]);
  let calls = 0;
  const broker = new MacCredentialBroker({
    async resolve(ref, requestedScope) {
      calls += 1;
      assert.equal(ref, reference);
      assert.deepEqual(requestedScope, scope);
      return bytes;
    }
  });
  const result = await broker.withCredential(reference, scope, async secret => Buffer.from(secret).toString("utf8"));
  assert.equal(result, "secret");
  assert.equal(calls, 1);
  assert.deepEqual([...bytes], [0, 0, 0, 0, 0, 0]);
});

test("rejects cross-tenant and cross-environment references before secret resolution", async () => {
  let calls = 0;
  const broker = new MacCredentialBroker({ async resolve() { calls += 1; return new Uint8Array([1]); } });
  await assert.rejects(
    broker.withCredential(reference.replace("tenant-123", "tenant-other"), scope, async () => undefined),
    /does not match/
  );
  await assert.rejects(
    broker.withCredential(reference, { ...scope, environment: "production" }, async () => undefined),
    /does not match/
  );
  assert.equal(calls, 0);
});

test("wipes secret bytes even when the consumer fails", async () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const broker = new MacCredentialBroker({ async resolve() { return bytes; } });
  await assert.rejects(
    broker.withCredential(reference, scope, async () => { throw new Error("adapter failure"); }),
    /adapter failure/
  );
  assert.deepEqual([...bytes], [0, 0, 0, 0]);
});

test("fails closed when no approved secret-manager adapter is configured", async () => {
  const broker = new MacCredentialBroker(new UnconfiguredMacSecretResolver());
  await assert.rejects(
    broker.withCredential(reference, scope, async () => undefined),
    /not configured/
  );
});

test("rejects proxy and accessor-backed credential scopes without executing attacker code", async () => {
  let trapCalls = 0;
  let getterCalls = 0;
  const broker = new MacCredentialBroker({
    async resolve() { throw new Error("resolver must not be called"); }
  });
  const hostile = new Proxy({}, {
    getPrototypeOf() { trapCalls += 1; throw new Error("prototype trap"); },
    ownKeys() { trapCalls += 1; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { trapCalls += 1; throw new Error("descriptor trap"); }
  });
  await assert.rejects(broker.withCredential(reference, hostile, async () => undefined), /Credential scope is invalid/);
  const accessorScope = Object.defineProperties({}, {
    tenantId: { enumerable: true, get() { getterCalls += 1; return scope.tenantId; } },
    providerId: { enumerable: true, value: scope.providerId },
    accountId: { enumerable: true, value: scope.accountId },
    environment: { enumerable: true, value: scope.environment },
    permission: { enumerable: true, value: scope.permission }
  });
  await assert.rejects(broker.withCredential(reference, accessorScope, async () => undefined), /data properties/);
  assert.equal(trapCalls, 0);
  assert.equal(getterCalls, 0);
});

test("accepts canonical colon-bearing tenant and account identifiers without double encoding", async () => {
  const scoped = { ...scope, tenantId: "tenant:123", accountId: "account:01" };
  const scopedReference = "vault://ulms/tenants/tenant:123/providers/aws/account:01/staging/deploy-token";
  let calls = 0;
  const broker = new MacCredentialBroker({
    async resolve(value, requestedScope) {
      calls += 1;
      assert.equal(value, scopedReference);
      assert.equal(requestedScope.tenantId, "tenant:123");
      assert.equal(requestedScope.accountId, "account:01");
      return new Uint8Array([7]);
    }
  });
  const result = await broker.withCredential(scopedReference, scoped, async secret => secret[0]);
  assert.equal(result, 7);
  assert.equal(calls, 1);
});

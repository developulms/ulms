const test = require("node:test");
const assert = require("node:assert/strict");
const { Observable, firstValueFrom } = require("rxjs");
const { TenantContextInterceptor } = require("../dist/tenancy/tenant-context.interceptor");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");

function executionContext(request) {
  return {
    switchToHttp: () => ({ getRequest: () => request })
  };
}

test("tenant interceptor establishes trusted tenant context for observable execution", async () => {
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext);
  const request = {
    user: {
      subjectId: "user-1",
      tenantIds: ["university-a"],
      permissions: ["academic.calendar.read"]
    },
    ulmsTenantId: "university-a"
  };

  let contextDuringExecution;
  const next = {
    handle: () => new Observable((subscriber) => {
      Promise.resolve().then(() => {
        contextDuringExecution = tenantContext.require();
        subscriber.next(tenantContext.tenantId);
        subscriber.complete();
      }).catch((error) => subscriber.error(error));
    })
  };

  const result = await firstValueFrom(interceptor.intercept(executionContext(request), next));

  assert.equal(result, "university-a");
  assert.equal(contextDuringExecution.tenantId, "university-a");
  assert.equal(contextDuringExecution.subjectId, "user-1");
  assert.equal(contextDuringExecution.principal, request.user);
  assert.equal(tenantContext.current, undefined);
});

test("tenant interceptor does not invent context for public infrastructure requests", async () => {
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext);
  const request = { headers: {} };
  const expected = new Observable((subscriber) => {
    assert.equal(tenantContext.current, undefined);
    subscriber.next("public");
    subscriber.complete();
  });
  let handleCalls = 0;
  const next = {
    handle: () => {
      handleCalls += 1;
      return expected;
    }
  };

  const actual = interceptor.intercept(executionContext(request), next);

  assert.equal(actual, expected);
  assert.equal(handleCalls, 1);
  assert.equal(await firstValueFrom(actual), "public");
  assert.equal(tenantContext.current, undefined);
});

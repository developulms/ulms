const test = require("node:test");
const assert = require("node:assert/strict");
const { Observable, throwError } = require("rxjs");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { TenantContextInterceptor } = require("../dist/tenancy/tenant-context.interceptor");

function httpContext(request) {
  return { switchToHttp: () => ({ getRequest: () => request }) };
}

test("tenant interceptor establishes trusted request context during async handler execution", async () => {
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext);
  const principal = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    roles: ["lecturer"],
    permissions: ["academic.course.read"]
  };
  const request = { user: principal, ulmsTenantId: "university-a" };
  let observed;

  await new Promise((resolve, reject) => {
    const stream = interceptor.intercept(httpContext(request), {
      handle: () => new Observable((subscriber) => {
        void Promise.resolve().then(() => {
          observed = tenantContext.require();
          subscriber.next("handled");
          subscriber.complete();
        }).catch(reject);
      })
    });

    stream.subscribe({
      next: (value) => assert.equal(value, "handled"),
      error: reject,
      complete: resolve
    });
  });

  assert.equal(observed.tenantId, "university-a");
  assert.equal(observed.subjectId, "staff-1");
  assert.equal(observed.principal.subjectId, principal.subjectId);
  assert.deepEqual(observed.principal.permissions, principal.permissions);
  assert.equal(tenantContext.current, undefined);
});

test("tenant interceptor does not create a tenant context for public infrastructure requests", () => {
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext);
  let handlerCalled = false;

  interceptor.intercept(httpContext({ headers: {} }), {
    handle: () => {
      handlerCalled = true;
      assert.throws(() => tenantContext.require(), /Tenant context is required/);
      return new Observable((subscriber) => subscriber.complete());
    }
  }).subscribe();

  assert.equal(handlerCalled, true);
  assert.equal(tenantContext.current, undefined);
});

test("tenant interceptor preserves handler errors without leaking tenant context", async () => {
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext);
  const failure = new Error("handler failed");
  const request = {
    user: { subjectId: "staff-2", tenantIds: ["university-b"] },
    ulmsTenantId: "university-b"
  };

  await new Promise((resolve) => {
    interceptor.intercept(httpContext(request), {
      handle: () => throwError(() => {
        assert.equal(tenantContext.tenantId, "university-b");
        return failure;
      })
    }).subscribe({
      error: (error) => {
        assert.equal(error, failure);
        resolve();
      }
    });
  });

  assert.equal(tenantContext.current, undefined);
});

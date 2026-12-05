const test = require("node:test");
const assert = require("node:assert/strict");
const { Observable, firstValueFrom } = require("rxjs");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { TenantContextInterceptor } = require("../dist/tenancy/tenant-context.interceptor");

function executionContext(request) {
  return {
    switchToHttp: () => ({ getRequest: () => request })
  };
}

function callHandler(factory) {
  return { handle: factory };
}

test("interceptor establishes validated tenant context for asynchronous observable work", async () => {
  const context = new TenantContextService();
  const interceptor = new TenantContextInterceptor(context);
  const request = {
    user: { subjectId: "staff-1", tenantIds: ["university-a"] },
    ulmsTenantId: "university-a"
  };

  assert.equal(context.current, undefined);
  const result = await firstValueFrom(interceptor.intercept(
    executionContext(request),
    callHandler(() => new Observable((subscriber) => {
      Promise.resolve().then(() => {
        subscriber.next({
          tenantId: context.tenantId,
          subjectId: context.require().subjectId
        });
        subscriber.complete();
      });
    }))
  ));

  assert.deepEqual(result, { tenantId: "university-a", subjectId: "staff-1" });
  assert.equal(context.current, undefined, "request context must not leak to the caller");
});

test("concurrent observable subscriptions retain independent tenant contexts", async () => {
  const context = new TenantContextService();
  const interceptor = new TenantContextInterceptor(context);

  const observeTenant = (tenantId, subjectId) => firstValueFrom(interceptor.intercept(
    executionContext({
      user: { subjectId, tenantIds: [tenantId] },
      ulmsTenantId: tenantId
    }),
    callHandler(() => new Observable((subscriber) => {
      setTimeout(() => {
        subscriber.next({
          tenantId: context.tenantId,
          subjectId: context.require().subjectId
        });
        subscriber.complete();
      }, 5);
    }))
  ));

  const results = await Promise.all([
    observeTenant("university-a", "staff-a"),
    observeTenant("university-b", "staff-b")
  ]);

  assert.deepEqual(results, [
    { tenantId: "university-a", subjectId: "staff-a" },
    { tenantId: "university-b", subjectId: "staff-b" }
  ]);
  assert.equal(context.current, undefined);
});

test("public/infrastructure requests without a principal do not acquire tenant context", async () => {
  const context = new TenantContextService();
  const interceptor = new TenantContextInterceptor(context);
  const result = await firstValueFrom(interceptor.intercept(
    executionContext({ headers: {} }),
    callHandler(() => new Observable((subscriber) => {
      subscriber.next(context.current);
      subscriber.complete();
    }))
  ));

  assert.equal(result, undefined);
  assert.equal(context.current, undefined);
});

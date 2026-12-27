const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { ForbiddenException } = require("@nestjs/common");

test("RBAC and ABAC permit a same-tenant owner with required permission and MFA", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const subject = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    roles: ["lecturer"],
    permissions: ["academic.grade.read"],
    mfaVerified: true
  };
  const resource = {
    type: "grade-record",
    id: "grade-1",
    tenantId: "university-a",
    ownerId: "staff-1",
    attributes: { status: "draft" }
  };

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal: subject }, () => {
    assert.doesNotThrow(() => authorization.assertAllowed(subject, resource, "read", {
      requiredPermissions: ["academic.grade.read"],
      anyRoles: ["lecturer", "registrar"],
      requireMfa: true,
      conditions: [
        { path: "subject.subjectId", operator: "equalsPath", otherPath: "resource.ownerId" },
        { path: "resource.attributes.status", operator: "equals", value: "draft" },
      ]
    }, {}));
  });
});

test("ABAC denies cross-tenant resources", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const subject = { subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["finance.read"] };
  const resource = { type: "invoice", tenantId: "university-b" };

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1" }, () => {
    assert.throws(
      () => authorization.assertAllowed(subject, resource, "read", { requiredPermissions: ["finance.read"] }),
      ForbiddenException
    );
  });
});

test("ABAC denies privileged actions without MFA", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const subject = { subjectId: "admin-1", tenantIds: ["university-a"], permissions: ["finance.refund.approve"] };
  const resource = { type: "refund", tenantId: "university-a" };

  tenantContext.run({ tenantId: "university-a", subjectId: "admin-1", principal: subject }, () => {
    assert.throws(
      () => authorization.assertAllowed(subject, resource, "approve", {
        requiredPermissions: ["finance.refund.approve"],
        requireMfa: true
      }),
      ForbiddenException
    );
  });
});

test("ABAC comparisons fail closed when either attribute is missing", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const subject = { subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["records.read"] };
  const resource = { type: "record", tenantId: "university-a" };

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1" }, () => {
    assert.throws(
      () => authorization.assertAllowed(subject, resource, "read", {
        conditions: [{ path: "resource.attributes.status", operator: "notEquals", value: "blocked" }]
      }),
      ForbiddenException
    );
    assert.throws(
      () => authorization.assertAllowed(subject, resource, "read", {
        conditions: [{ path: "subject.attributes.department", operator: "equalsPath", otherPath: "resource.attributes.department" }]
      }),
      ForbiddenException
    );
  });
});

test("ABAC ignores caller-supplied privilege escalation and uses the trusted context principal", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trustedSubject = {
    subjectId: "staff-1", tenantIds: ["university-a"], roles: ["lecturer"],
    permissions: ["academic.grade.read"], mfaVerified: false,
    attributes: { department: "science" }
  };
  const forgedSubject = {
    subjectId: "staff-1", tenantIds: ["university-a", "university-b"],
    roles: ["platform-admin"], permissions: ["*"], mfaVerified: true,
    attributes: { department: "finance" }
  };
  const resource = { type: "grade-record", tenantId: "university-a" };

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal: trustedSubject }, () => {
    assert.throws(() => authorization.assertAllowed(forgedSubject, resource, "approve", {
      requiredPermissions: ["finance.refund.approve"], anyRoles: ["platform-admin"], requireMfa: true
    }), ForbiddenException);
    assert.throws(() => authorization.assertAllowed(forgedSubject, resource, "read", {
      conditions: [{ path: "subject.attributes.department", operator: "equals", value: "finance" }]
    }), ForbiddenException);
  });
});

test("authorization denies when tenant context has no trusted principal", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const caller = { subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["*"] };
  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1" }, () => {
    assert.throws(() => authorization.assertAllowed(caller, { type: "record", tenantId: "university-a" }, "read", {}), ForbiddenException);
  });
});


test("ABAC fails closed on accessor-backed resource and environment attributes without invoking getters", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trustedSubject = {
    subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["records.read"]
  };
  let resourceGetterInvoked = false;
  let environmentGetterInvoked = false;
  const attributes = {};
  Object.defineProperty(attributes, "classification", {
    enumerable: true,
    get() {
      resourceGetterInvoked = true;
      return "public";
    }
  });
  const environment = {};
  Object.defineProperty(environment, "network", {
    enumerable: true,
    get() {
      environmentGetterInvoked = true;
      return "trusted";
    }
  });

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal: trustedSubject }, () => {
    assert.throws(() => authorization.assertAllowed(
      trustedSubject,
      { type: "record", tenantId: "university-a", attributes },
      "read",
      { conditions: [{ path: "resource.attributes.classification", operator: "equals", value: "public" }] },
      environment
    ), ForbiddenException);
    assert.throws(() => authorization.assertAllowed(
      trustedSubject,
      { type: "record", tenantId: "university-a" },
      "read",
      { conditions: [{ path: "environment.network", operator: "equals", value: "trusted" }] },
      environment
    ), ForbiddenException);
  });

  assert.equal(resourceGetterInvoked, false);
  assert.equal(environmentGetterInvoked, false);
});

test("ABAC identity and tenant selectors require own data properties without invoking getters", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trustedSubject = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: ["records.read"]
  };
  let subjectGetterInvoked = false;
  let resourceGetterInvoked = false;
  const accessorSubject = {};
  Object.defineProperty(accessorSubject, "subjectId", {
    enumerable: true,
    get() {
      subjectGetterInvoked = true;
      return "staff-1";
    }
  });
  const accessorResource = { type: "record" };
  Object.defineProperty(accessorResource, "tenantId", {
    enumerable: true,
    get() {
      resourceGetterInvoked = true;
      return "university-a";
    }
  });
  const inheritedResource = Object.create({ tenantId: "university-a" });
  inheritedResource.type = "record";

  tenantContext.run({
    tenantId: "university-a",
    subjectId: "staff-1",
    principal: trustedSubject
  }, () => {
    assert.throws(
      () => authorization.assertAllowed(accessorSubject, { type: "record", tenantId: "university-a" }, "read", {}),
      ForbiddenException
    );
    assert.throws(
      () => authorization.assertAllowed(trustedSubject, accessorResource, "read", {}),
      ForbiddenException
    );
    assert.throws(
      () => authorization.assertAllowed(trustedSubject, inheritedResource, "read", {}),
      ForbiddenException
    );
  });

  assert.equal(subjectGetterInvoked, false);
  assert.equal(resourceGetterInvoked, false);
});

test("ABAC in and contains operators reject accessor-backed arrays without invoking getters", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trustedSubject = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: ["records.read"]
  };
  let actualGetterInvoked = false;
  let policyGetterInvoked = false;
  const actualValues = [];
  Object.defineProperty(actualValues, "0", {
    enumerable: true,
    configurable: true,
    get() {
      actualGetterInvoked = true;
      return "active";
    }
  });
  actualValues.length = 1;
  const policyValues = [];
  Object.defineProperty(policyValues, "0", {
    enumerable: true,
    configurable: true,
    get() {
      policyGetterInvoked = true;
      return "active";
    }
  });
  policyValues.length = 1;

  tenantContext.run({
    tenantId: "university-a",
    subjectId: "staff-1",
    principal: trustedSubject
  }, () => {
    assert.throws(
      () => authorization.assertAllowed(
        trustedSubject,
        { type: "record", tenantId: "university-a", attributes: { tags: actualValues } },
        "read",
        { conditions: [{ path: "resource.attributes.tags", operator: "contains", value: "active" }] }
      ),
      ForbiddenException
    );
    assert.throws(
      () => authorization.assertAllowed(
        trustedSubject,
        { type: "record", tenantId: "university-a", attributes: { status: "active" } },
        "read",
        { conditions: [{ path: "resource.attributes.status", operator: "in", value: policyValues }] }
      ),
      ForbiddenException
    );
  });

  assert.equal(actualGetterInvoked, false);
  assert.equal(policyGetterInvoked, false);
});

test("ABAC in and contains operators reject custom-prototype arrays", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trustedSubject = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: ["records.read"]
  };
  const customArray = ["active"];
  Object.setPrototypeOf(customArray, Object.create(Array.prototype));

  tenantContext.run({
    tenantId: "university-a",
    subjectId: "staff-1",
    principal: trustedSubject
  }, () => {
    assert.throws(
      () => authorization.assertAllowed(
        trustedSubject,
        { type: "record", tenantId: "university-a", attributes: { tags: customArray } },
        "read",
        { conditions: [{ path: "resource.attributes.tags", operator: "contains", value: "active" }] }
      ),
      ForbiddenException
    );
    assert.throws(
      () => authorization.assertAllowed(
        trustedSubject,
        { type: "record", tenantId: "university-a", attributes: { status: "active" } },
        "read",
        { conditions: [{ path: "resource.attributes.status", operator: "in", value: customArray }] }
      ),
      ForbiddenException
    );
  });
});


test("authorization revalidates trusted principal tenant and entitlement arrays at the decision boundary", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const customArray = (values) => {
    const result = [...values];
    Object.setPrototypeOf(result, Object.create(Array.prototype));
    return result;
  };
  const malformedPrincipals = [
    { subjectId: "staff-1", tenantIds: customArray(["university-a"]), permissions: ["records.read"] },
    { subjectId: "staff-1", tenantIds: ["university-a"], permissions: customArray(["records.read"]) },
    { subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["records.read"], roles: customArray(["lecturer"]) },
    { subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["records.read", "records.read"] },
    { subjectId: "staff-1", tenantIds: ["university-a"], permissions: [" records.read"] },
    { subjectId: "staff-1", tenantIds: ["university-a"], permissions: new Array(501).fill("records.read") }
  ];
  let getterInvoked = false;
  const accessorPermissions = ["records.read"];
  Object.defineProperty(accessorPermissions, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterInvoked = true;
      return "records.read";
    }
  });
  malformedPrincipals.push({
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: accessorPermissions
  });

  for (const principal of malformedPrincipals) {
    // Simulate an upstream context producer that bypasses TenantContextService's
    // snapshot validation. Authorization must independently fail closed.
    tenantContext.require = () => ({
      tenantId: "university-a",
      subjectId: "staff-1",
      principal
    });
    assert.throws(
      () => authorization.assertAllowed(
        principal,
        { type: "record", tenantId: "university-a" },
        "read",
        { requiredPermissions: ["records.read"] }
      ),
      ForbiddenException
    );
  }
  assert.equal(getterInvoked, false);
});


test("ABAC rejects Proxy-backed and revoked Proxy entitlement arrays before array inspection", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const base = {
    subjectId: "staff-1", tenantIds: ["university-a"],
    permissions: ["records.read"], roles: ["registrar"]
  };
  const hostile = new Proxy(["records.read"], {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); },
    get() { throw new Error("get trap"); }
  });
  const revoked = Proxy.revocable(["records.read"], {});
  revoked.revoke();
  for (const permissions of [hostile, revoked.proxy]) {
    const principal = { ...base, permissions };
    tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal }, () => {
      assert.throws(() => authorization.assertAllowed(principal,
        { type: "record", tenantId: "university-a" }, "read",
        { requiredPermissions: ["records.read"] }), ForbiddenException);
    });
  }
});

test("ABAC rejects Proxy-backed principal and resource objects without invoking traps", () => {
  const tenantContext = new TenantContextService();
  const authorization = new AuthorizationService(tenantContext);
  const trusted = {
    subjectId: "staff-1", tenantIds: ["university-a"], permissions: ["records.read"]
  };
  const hostile = new Proxy(trusted, {
    getPrototypeOf() { throw new Error("prototype trap"); },
    getOwnPropertyDescriptor() { throw new Error("descriptor trap"); }
  });
  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal: hostile }, () => {
    assert.throws(() => authorization.assertAllowed(hostile,
      { type: "record", tenantId: "university-a" }, "read", {}), ForbiddenException);
  });
  const revoked = Proxy.revocable({ type: "record", tenantId: "university-a" }, {});
  revoked.revoke();
  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1", principal: trusted }, () => {
    assert.throws(() => authorization.assertAllowed(trusted, revoked.proxy, "read", {}), ForbiddenException);
  });
});

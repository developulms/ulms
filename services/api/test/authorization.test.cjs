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

  tenantContext.run({ tenantId: "university-a", subjectId: "staff-1" }, () => {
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

  tenantContext.run({ tenantId: "university-a", subjectId: "admin-1" }, () => {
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

const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentToolRegistry } = require("../dist/agent/agent-tool-registry.service");

const permission = "agent.tool.calendar_read";
const definition = (overrides = {}) => ({
  name: "calendar_read",
  description: "Read the current institution's published academic calendar.",
  permission,
  risk: "read",
  timeoutMs: 1000,
  input: {
    type: "object",
    properties: { academicYear: { type: "string", maxLength: 16 } },
    required: ["academicYear"],
    additionalProperties: false
  },
  async execute(input, context) {
    return { academicYear: input.academicYear, tenantId: context.tenantId };
  },
  ...overrides
});

function fixture({ permissions = [permission], principal = true } = {}) {
  const tenant = new TenantContextService();
  const registry = new AgentToolRegistry(tenant);
  registry.register(definition());
  const context = {
    tenantId: "tenant-a",
    subjectId: "user-a",
    ...(principal ? { principal: { subjectId: "user-a", tenantIds: ["tenant-a"], permissions } } : {})
  };
  return { tenant, registry, context };
}

test("tool registry executes a read-only tool only with verified tenant and user permission", async () => {
  const f = fixture();
  const result = await f.tenant.run(f.context, () => f.registry.execute("calendar_read", { academicYear: "2026/2027" }));
  assert.deepEqual({ ...result.output }, { academicYear: "2026/2027", tenantId: "tenant-a" });
});

test("tool registry denies execution without authenticated principal or explicit permission", async () => {
  const missingPrincipal = fixture({ principal: false });
  await assert.rejects(
    missingPrincipal.tenant.run(missingPrincipal.context, () => missingPrincipal.registry.execute("calendar_read", { academicYear: "2026/2027" })),
    ForbiddenException
  );
  const missingPermission = fixture({ permissions: [] });
  await assert.rejects(
    missingPermission.tenant.run(missingPermission.context, () => missingPermission.registry.execute("calendar_read", { academicYear: "2026/2027" })),
    ForbiddenException
  );
});

test("tool registry rejects unknown properties and missing required values", async () => {
  const f = fixture();
  await assert.rejects(
    f.tenant.run(f.context, () => f.registry.execute("calendar_read", { academicYear: "2026/2027", tenantId: "tenant-b" })),
    BadRequestException
  );
  await assert.rejects(
    f.tenant.run(f.context, () => f.registry.execute("calendar_read", {})),
    BadRequestException
  );
});

test("tool registry rejects side-effecting tools until governed approvals are available", async () => {
  const f = fixture();
  const sideEffect = definition({ name: "publish_results", risk: "side_effect" });
  const other = new AgentToolRegistry(f.tenant);
  other.register(sideEffect);
  await assert.rejects(
    f.tenant.run(f.context, () => other.execute("publish_results", { academicYear: "2026/2027" })),
    ForbiddenException
  );
});

test("tool registry rejects unsafe output fields and duplicate tool registrations", async () => {
  const f = fixture();
  const unsafe = new AgentToolRegistry(f.tenant);
  unsafe.register(definition({ name: "unsafe_read", async execute() { return { accessToken: "secret" }; } }));
  await assert.rejects(
    f.tenant.run(f.context, () => unsafe.execute("unsafe_read", { academicYear: "2026/2027" })),
    /prohibited/
  );
  assert.throws(() => f.registry.register(definition()), /already registered/);
});

test("tool registry enforces its execution timeout even when an adapter ignores cancellation", async () => {
  const f = fixture();
  const slow = new AgentToolRegistry(f.tenant);
  slow.register(definition({
    name: "slow_read",
    timeoutMs: 100,
    async execute() { return new Promise(() => {}); }
  }));
  await assert.rejects(
    f.tenant.run(f.context, () => slow.execute("slow_read", { academicYear: "2026/2027" })),
    /timed out/
  );
});

test("tool registry propagates caller cancellation and stops awaiting the adapter", async () => {
  const f = fixture();
  const controller = new AbortController();
  const cancellable = new AgentToolRegistry(f.tenant);
  cancellable.register(definition({
    name: "cancellable_read",
    async execute(_input, context) {
      return new Promise((resolve, reject) => {
        context.signal.addEventListener("abort", () => reject(new Error("adapter aborted")), { once: true });
      });
    }
  }));
  const pending = f.tenant.run(f.context, () =>
    cancellable.execute("cancellable_read", { academicYear: "2026/2027" }, controller.signal)
  );
  controller.abort();
  await assert.rejects(pending, /cancelled/);
});

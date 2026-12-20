export type TenantLifecycleState =
  | "provisioning" | "active" | "suspended" | "retiring" | "retired" | "provisioning_failed";

export interface TenantLifecycleRecord {
  readonly tenantId: string;
  readonly state: TenantLifecycleState;
  readonly version: number;
}

const TENANT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,127}$/;
const TRANSITIONS: Readonly<Record<TenantLifecycleState, readonly TenantLifecycleState[]>> = Object.freeze({
  provisioning: Object.freeze(["active", "provisioning_failed"]),
  active: Object.freeze(["suspended", "retiring"]),
  suspended: Object.freeze(["active", "retiring"]),
  retiring: Object.freeze(["retired", "active"]),
  retired: Object.freeze([]),
  provisioning_failed: Object.freeze(["provisioning"])
});

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function normalizeTenantLifecycleRecord(input: unknown): TenantLifecycleRecord {
  if (!isRecord(input)) throw new Error("Tenant lifecycle record must be an object.");
  for (const key of Object.keys(input)) {
    if (!["tenantId", "state", "version"].includes(key)) {
      throw new Error("Unsupported tenant lifecycle property: " + key);
    }
  }
  const { tenantId, state, version } = input;
  if (typeof tenantId !== "string" || !TENANT_ID_PATTERN.test(tenantId)) {
    throw new Error("Tenant identifier is invalid.");
  }
  if (typeof state !== "string" || !Object.prototype.hasOwnProperty.call(TRANSITIONS, state)) {
    throw new Error("Tenant lifecycle state is unsupported.");
  }
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) {
    throw new Error("Tenant lifecycle version must be a positive safe integer.");
  }
  return Object.freeze({ tenantId, state: state as TenantLifecycleState, version });
}

/** Return a new versioned state; persistence must use atomic compare-and-set on the prior version. */
export function transitionTenantLifecycle(
  currentInput: unknown,
  nextState: unknown,
  expectedVersion: unknown
): TenantLifecycleRecord {
  const current = normalizeTenantLifecycleRecord(currentInput);
  if (expectedVersion !== current.version) throw new Error("Tenant lifecycle version conflict.");
  if (typeof nextState !== "string" || !Object.prototype.hasOwnProperty.call(TRANSITIONS, nextState)) {
    throw new Error("Requested tenant lifecycle state is unsupported.");
  }
  if (!TRANSITIONS[current.state].includes(nextState as TenantLifecycleState)) {
    throw new Error("Tenant lifecycle transition is not permitted.");
  }
  return Object.freeze({
    tenantId: current.tenantId,
    state: nextState as TenantLifecycleState,
    version: current.version + 1
  });
}

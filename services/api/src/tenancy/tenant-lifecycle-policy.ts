export const TENANT_LIFECYCLE_STATUSES = [
  "provisioning",
  "active",
  "suspended",
  "archived"
] as const;

export type TenantLifecycleStatus = typeof TENANT_LIFECYCLE_STATUSES[number];

export const TENANT_LIFECYCLE_ACTIONS = [
  "activate",
  "suspend",
  "reactivate",
  "archive"
] as const;

export type TenantLifecycleAction = typeof TENANT_LIFECYCLE_ACTIONS[number];

export interface TenantLifecycleTransitionInput {
  readonly currentStatus: TenantLifecycleStatus;
  readonly action: TenantLifecycleAction;
  readonly reason?: string;
}

export interface TenantLifecycleTransition {
  readonly previousStatus: TenantLifecycleStatus;
  readonly status: TenantLifecycleStatus;
  readonly action: TenantLifecycleAction;
  readonly reason?: string;
}

const TRANSITIONS: Readonly<Record<TenantLifecycleAction, Readonly<Partial<Record<TenantLifecycleStatus, TenantLifecycleStatus>>>>> =
  Object.freeze({
    activate: Object.freeze({ provisioning: "active" }),
    suspend: Object.freeze({ active: "suspended" }),
    reactivate: Object.freeze({ suspended: "active" }),
    archive: Object.freeze({ active: "archived", suspended: "archived" })
  });

const REASON_REQUIRED = new Set<TenantLifecycleAction>(["suspend", "archive"]);
const MIN_REASON_LENGTH = 8;
const MAX_REASON_LENGTH = 500;

/**
 * Resolve the allowed tenant lifecycle state change.
 *
 * This is a deterministic domain policy only. Callers must still enforce
 * platform authorization, recent MFA, tenant ownership, optimistic
 * concurrency, MongoDB transactionality and audit/outbox persistence.
 */
export function resolveTenantLifecycleTransition(
  input: TenantLifecycleTransitionInput
): TenantLifecycleTransition {
  if (!input || typeof input !== "object") {
    throw new Error("A tenant lifecycle transition is required.");
  }

  if (!TENANT_LIFECYCLE_STATUSES.includes(input.currentStatus)) {
    throw new Error("Tenant lifecycle status is invalid.");
  }

  if (!TENANT_LIFECYCLE_ACTIONS.includes(input.action)) {
    throw new Error("Tenant lifecycle action is invalid.");
  }

  const nextStatus = TRANSITIONS[input.action][input.currentStatus];
  if (!nextStatus) {
    throw new Error(`Tenant cannot ${input.action} from ${input.currentStatus}.`);
  }

  let reason: string | undefined;
  if (input.reason !== undefined) {
    if (typeof input.reason !== "string") {
      throw new Error("Tenant lifecycle reason must be text.");
    }
    reason = input.reason.trim();
    if (reason.length < MIN_REASON_LENGTH || reason.length > MAX_REASON_LENGTH) {
      throw new Error("Tenant lifecycle reason must contain 8 to 500 characters.");
    }
  } else if (REASON_REQUIRED.has(input.action)) {
    throw new Error("A reason is required for this tenant lifecycle action.");
  }

  return Object.freeze({
    previousStatus: input.currentStatus,
    status: nextStatus,
    action: input.action,
    ...(reason === undefined ? {} : { reason })
  });
}

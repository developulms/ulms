const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UTC_ISO = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/;
const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export function isMacApprovalId(value) {
  return typeof value === "string" && UUID.test(value);
}

export function isMacApprovalReference(value) {
  return isObject(value) && isMacApprovalId(value.approvalId);
}

export function normalizeMacPolicyDraft(value) {
  if (!isObject(value)) throw new TypeError("A policy draft is required.");
  const policy = {
    tenantId: typeof value.tenantId === "string" ? value.tenantId.trim() : "",
    id: typeof value.id === "string" ? value.id.trim() : "",
    effect: value.effect,
    action: typeof value.action === "string" ? value.action.trim() : "",
    resourceType: typeof value.resourceType === "string" ? value.resourceType.trim() : "",
    status: value.status,
    validFrom: value.validFrom,
    validUntil: value.validUntil
  };
  for (const [label, field] of [["Tenant identifier", policy.tenantId], ["Policy identifier", policy.id], ["Action", policy.action], ["Resource type", policy.resourceType]]) {
    if (!field || field.length > 128) throw new Error(label + " must contain 1–128 non-whitespace characters.");
  }
  if (!["ALLOW", "DENY"].includes(policy.effect)) throw new Error("Policy effect must be ALLOW or DENY.");
  if (!["ACTIVE", "DISABLED"].includes(policy.status)) throw new Error("Policy status must be ACTIVE or DISABLED.");
  if (typeof policy.validFrom !== "string" || typeof policy.validUntil !== "string" ||
      !UTC_ISO.test(policy.validFrom) || !UTC_ISO.test(policy.validUntil)) {
    throw new Error("Policy validity must use explicit UTC ISO timestamps.");
  }
  const from = Date.parse(policy.validFrom), until = Date.parse(policy.validUntil);
  if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from) {
    throw new Error("Policy validity must contain valid timestamps and the end must be after the start.");
  }
  return policy;
}

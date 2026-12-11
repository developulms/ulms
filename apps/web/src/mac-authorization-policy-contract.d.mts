export type MacAuthorizationPolicyDraft = {
  tenantId: string; id: string; effect: "ALLOW" | "DENY"; action: string;
  resourceType: string; status: "ACTIVE" | "DISABLED"; validFrom: string; validUntil: string;
};
export function isMacApprovalId(value: unknown): value is string;
export function isMacApprovalReference(value: unknown): value is { approvalId: string };
export function normalizeMacPolicyDraft(value: unknown): MacAuthorizationPolicyDraft;

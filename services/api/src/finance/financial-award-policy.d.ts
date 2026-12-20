export type FinancialAwardKind = "scholarship" | "sponsorship" | "waiver";
export type FinancialAwardValueType = "fixed_minor" | "percentage";
export type FinancialAwardProposalInput = {
  awardId: string; learnerId: string; kind: FinancialAwardKind; programReference: string;
  fundingSourceReference: string; eligibilityRuleReference: string; currency: string;
  valueType: FinancialAwardValueType; value: number; maximumValueMinor?: number;
  effectiveFrom: string; effectiveTo: string; status?: "draft";
  nonStackingGroup?: string; reason: string;
};
export type FinancialAwardProposal = Readonly<FinancialAwardProposalInput & { schemaVersion: 1; status: "draft" }>;
export type FinancialAwardApprovalInput = {
  awardId: string; requesterId: string; approverId: string; approvedAt: string;
  authorizationReference: string; auditReference: string;
};
export function createFinancialAwardProposal(input: FinancialAwardProposalInput): FinancialAwardProposal;
export function validateFinancialAwardApproval(input: FinancialAwardApprovalInput): Readonly<FinancialAwardApprovalInput & { schemaVersion: 1 }>;

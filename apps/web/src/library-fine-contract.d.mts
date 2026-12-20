export type LibraryFineAssessment = Readonly<{
  schemaVersion: 1; loanId: string; itemId: string; policyId: string;
  dueAt: string; assessedAt: string; overdueDays: number; gracePeriodDays: number;
  dailyRateMinor: number; amountMinor: number; currency: string; status: "assessed";
}>;
export function isLibraryFineAssessment(value: unknown): value is LibraryFineAssessment;

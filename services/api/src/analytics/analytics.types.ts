export interface OperationalResourceCount {
  readonly resourceType: string;
  readonly status: string;
  readonly count: number;
}
export interface EnrollmentOfferingCount {
  readonly courseOfferingId: string;
  readonly activeEnrollments: number;
}
export interface InstitutionalOperationalSummary {
  readonly generatedAt: string;
  readonly totals: Readonly<Record<string, number>>;
  readonly byStatus: readonly OperationalResourceCount[];
}

export interface EnrollmentProgramCount {
  readonly programId: string;
  readonly programName: string;
  readonly activeEnrollments: number;
  readonly activeOfferings: number;
}

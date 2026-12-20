export interface ResponsibilityAssignmentInput {
  assignmentId: string; staffId: string; organizationUnitId: string;
  responsibilityKey: string; effectiveFrom: string; effectiveTo?: string | null;
}
export interface ResponsibilityAssignment extends ResponsibilityAssignmentInput { effectiveTo: string | null; }
export interface ResponsibilityAssignmentConflict {
  assignmentIds: readonly [string, string]; staffId: string; organizationUnitId: string;
  responsibilityKey: string; overlapFrom: string; overlapTo: string | null;
}
export function normalizeResponsibilityAssignment(input: ResponsibilityAssignmentInput): Readonly<ResponsibilityAssignment>;
export function findResponsibilityAssignmentConflicts(assignments: ResponsibilityAssignmentInput[]): readonly Readonly<ResponsibilityAssignmentConflict>[];

export type GradebookTabId = "assessments" | "roster" | "moderation" | "grading" | "results";
export const GRADEBOOK_TABS: readonly { id: GradebookTabId; label: string; available: boolean }[];
export function getNextGradebookTabIndex(currentIndex: number, key: string): number | null;

export type Assessment = {
  _id: string;
  courseOfferingId: string;
  name: string;
  description?: string;
  maxScore: number;
  weightPercentage: number;
  dueAt?: string;
  status: "draft" | "open" | "submitted" | "approved" | "rejected" | "published";
  createdAt: string;
  updatedAt: string;
};
export function isAssessmentList(value: unknown, offeringId: string): value is { items: Assessment[]; limit: number };

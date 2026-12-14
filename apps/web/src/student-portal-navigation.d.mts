export type StudentDestination = {
  view: string;
  label: string;
  detail: string;
  readiness: "partial" | "planned";
};

export const STUDENT_DESTINATIONS: readonly StudentDestination[];

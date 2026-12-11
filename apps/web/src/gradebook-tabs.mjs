export const GRADEBOOK_TABS = Object.freeze([
  Object.freeze({ id: "assessments", label: "Assessments", available: true }),
  Object.freeze({ id: "roster", label: "Roster & scores", available: false }),
  Object.freeze({ id: "moderation", label: "Moderation", available: false }),
  Object.freeze({ id: "grading", label: "Grading schemes", available: false }),
  Object.freeze({ id: "results", label: "Results & releases", available: false })
]);

export function getNextGradebookTabIndex(currentIndex, key) {
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= GRADEBOOK_TABS.length) return null;
  if (key === "ArrowRight") return (currentIndex + 1) % GRADEBOOK_TABS.length;
  if (key === "ArrowLeft") return (currentIndex - 1 + GRADEBOOK_TABS.length) % GRADEBOOK_TABS.length;
  if (key === "Home") return 0;
  if (key === "End") return GRADEBOOK_TABS.length - 1;
  return null;
}

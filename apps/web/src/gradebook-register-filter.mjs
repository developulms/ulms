export function filterGradebookAssessments(assessments = [], query = "", status = "all") {
  const normalized = typeof query === "string" ? query.trim().toLocaleLowerCase() : "";
  const allowedStatuses = new Set(["draft", "open", "submitted", "approved", "rejected", "published"]);
  const selectedStatus = allowedStatuses.has(status) ? status : "all";
  return assessments.filter(item => {
    if (selectedStatus !== "all" && item.status !== selectedStatus) return false;
    if (!normalized) return true;
    return [item._id, item.name, item.description ?? ""].join(" ").toLocaleLowerCase().includes(normalized);
  });
}

export function filterReleasedSnapshots(snapshots = [], query = "", sort = "newest") {
  if (!Array.isArray(snapshots)) return [];
  const normalized = typeof query === "string" ? query.trim().toLocaleLowerCase() : "";
  const selectedSort = ["newest", "oldest", "course"].includes(sort) ? sort : "newest";
  const filtered = snapshots.filter(snapshot => {
    if (!snapshot || typeof snapshot !== "object") return false;
    if (!normalized) return true;
    return [
      snapshot.snapshotId,
      snapshot.courseOfferingId,
      snapshot.gradingScheme?.name ?? "",
      snapshot.release?.releaseEventId ?? ""
    ].join(" ").toLocaleLowerCase().includes(normalized);
  });
  return filtered
    .map((snapshot, index) => ({ snapshot, index }))
    .sort((left, right) => {
      if (selectedSort === "course") {
        return String(left.snapshot.courseOfferingId).localeCompare(String(right.snapshot.courseOfferingId)) || left.index - right.index;
      }
      const dateOrder = Date.parse(left.snapshot.release.releasedAt) - Date.parse(right.snapshot.release.releasedAt);
      return (selectedSort === "oldest" ? dateOrder : -dateOrder) || left.index - right.index;
    })
    .map(entry => entry.snapshot);
}

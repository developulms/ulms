const SUPPORTED_KEYS = new Set(["ArrowLeft", "ArrowRight", "Home", "End"]);

/** Resolve the next enabled workspace tab for the WAI-ARIA tabs keyboard pattern. */
export function getNextWorkspaceTabId(availableTabIds, activeTabId, key) {
  if (!Array.isArray(availableTabIds) || availableTabIds.length === 0 || !SUPPORTED_KEYS.has(key)) return null;

  const foundIndex = availableTabIds.indexOf(activeTabId);
  const activeIndex = foundIndex < 0 ? 0 : foundIndex;
  if (key === "Home") return availableTabIds[0];
  if (key === "End") return availableTabIds[availableTabIds.length - 1];

  const offset = key === "ArrowRight" ? 1 : -1;
  const nextIndex = (activeIndex + offset + availableTabIds.length) % availableTabIds.length;
  return availableTabIds[nextIndex];
}

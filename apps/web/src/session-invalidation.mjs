const SESSION_INVALIDATION_KEY = "ulms.session.invalidated";

/** Broadcast logout/expiry without persisting credentials or identity data. */
export function announceSessionInvalidation(storage): void {
  try {
    const targetStorage = storage || window.localStorage;
    targetStorage.setItem(SESSION_INVALIDATION_KEY, String(Date.now()) + ":" + String(Math.random()));
  } catch {
    // Storage may be unavailable; the current tab still completes local cleanup.
  }
}

/** Listen only to other tabs; the browser does not fire storage events in the writing tab. */
export function subscribeToSessionInvalidation(
  onInvalidated: () => void,
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window
): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === SESSION_INVALIDATION_KEY && event.newValue !== null) onInvalidated();
  };
  target.addEventListener("storage", handler as EventListener);
  return () => target.removeEventListener("storage", handler as EventListener);
}

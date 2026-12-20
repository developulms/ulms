export type NotificationPageItem = { notificationId: string; [key: string]: unknown };

export function mergeNotificationPage<T extends NotificationPageItem>(existing: T[], incoming: T[]): T[];

export function isNotificationCursorCycle(
  consumedCursors: Set<string>,
  requestedCursor: string,
  nextCursor: string | null
): boolean;

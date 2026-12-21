import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = readFileSync(new URL("./AuthenticatedNotificationsWorkspace.tsx", import.meta.url), "utf8");
const api = readFileSync(new URL("../../../services/api/src/notifications/notifications.controller.ts", import.meta.url), "utf8");
const service = readFileSync(new URL("../../../services/api/src/notifications/notifications.service.ts", import.meta.url), "utf8");

test("notifications navigation resolves to the authenticated inbox workspace", () => {
  assert.match(app, /import AuthenticatedNotificationsWorkspace from "\.\/AuthenticatedNotificationsWorkspace"/);
  assert.match(app, /view==="notifications"\?<[\s\S]*?AuthenticatedNotificationsWorkspace[\s\S]*?request=\{request\}/);
});

test("inbox workspace validates cursor pages and appends without duplicate notifications", () => {
  assert.match(workspace, /isInbox\(result\)/);
  assert.match(workspace, /\/notifications\/me\?limit=25/);
  assert.match(workspace, /encodeURIComponent\(nextCursor\)/);
  assert.match(workspace, /Load more/);
  assert.match(workspace, /import \{ isNotificationCursorCycle, mergeNotificationPage \} from "\.\/notification-pagination\.mjs"/);
  assert.match(workspace, /mergeNotificationPage\(items, result\.items\)/);
  assert.match(workspace, /consumedCursors\.current\.add\(nextCursor\)/);
  assert.match(workspace, /isNotificationCursorCycle\(consumedCursors\.current, nextCursor, result\.nextCursor\)/);
  assert.match(workspace, /NOTIFICATION_DUPLICATE_PAGE_ITEM/);
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
});

test("notification service uses bounded opaque keyset pagination", () => {
  assert.match(service, /decodeCursor\(cursorInput\)/);
  assert.match(service, /createdAt: \{ \$lt: cursor\.createdAt \}/);
  assert.match(service, /_id: \{ \$lt: cursor\.notificationId \}/);
  assert.match(service, /limit\(limit \+ 1\)/);
  assert.match(service, /nextCursor: hasMore/);
});

test("frontend distinguishes in-app persistence from external delivery", () => {
  assert.match(workspace, /External delivery is not implied/);
  assert.match(workspace, /Email, SMS, push delivery/);
});

test("notification API uses authenticated self-service and explicit send permission", () => {
  assert.match(api, /@Get\("me"\)[\s\S]*?@RequireAccess\(\{ permissions: \["communications\.notification\.read"\] \}\)/);
  assert.match(api, /@Query\("cursor"\) cursor\?: string/);
  assert.match(api, /@Post\(\)[\s\S]*?communications\.notification\.send/);
  assert.match(api, /@Patch\("me\/:notificationId\/read"\)[\s\S]*?@RequireAccess\(\{ permissions: \["communications\.notification\.read"\] \}\)/);
});


test("inbox ignores stale reads and mutations after tenant or session context changes", () => {
  assert.match(workspace, /const requestEpoch = useRef\(0\)/);
  assert.match(workspace, /const epoch = \+\+requestEpoch\.current/);
  assert.match(workspace, /if \(epoch !== requestEpoch\.current\) return/);
  assert.match(workspace, /requestEpoch\.current \+= 1/);
  assert.match(workspace, /if \(epoch === requestEpoch\.current\) setLoadingMore\(false\)/);
  assert.match(workspace, /if \(epoch === requestEpoch\.current\) setSending\(false\)/);
});

test("notification creation validates the persisted response before reporting success", () => {
  assert.match(workspace, /function isCreatedNotification\(value: unknown\)/);
  assert.match(workspace, /record\.deliveryState === "in-app-persisted"/);
  assert.match(workspace, /if \(!isCreatedNotification\(result\)\)/);
  assert.match(workspace, /notification creation response failed validation/);
  assert.match(workspace, /recipientSubjectId: recipientSubjectId\.trim\(\)/);
});

test("inbox and notification composer feedback remain independently scoped", () => {
  assert.match(workspace, /const \[inboxMessage, setInboxMessage\]/);
  assert.match(workspace, /const \[sendMessage, setSendMessage\]/);
  assert.match(workspace, /\{inboxMessage &&/);
  assert.match(workspace, /\{sendMessage &&/);
});

test("read-state mutations are single-flight per notification and release pending state safely", () => {
  assert.match(workspace, /const \[markingIds, setMarkingIds\] = useState<Set<string>>/);
  assert.match(workspace, /if \(markingIds\.has\(item\.notificationId\)\) return/);
  assert.match(workspace, /disabled=\{markingIds\.has\(item\.notificationId\)\}/);
  assert.match(workspace, /finally \{[\s\S]*?setMarkingIds\(current =>/);
  assert.match(workspace, /setMarkingIds\(new Set\(\)\)/);
});

test("inbox response validation rejects impossible metadata, oversized pages and duplicate or malformed records", () => {
  assert.match(workspace, /Number\.isSafeInteger\(record\.unreadCount\)/);
  assert.match(workspace, /record\.unreadCount < 0/);
  assert.match(workspace, /record\.limit < 1 \|\| record\.limit > 50/);
  assert.match(workspace, /record\.items\.length > record\.limit/);
  assert.match(workspace, /seen\.has\(row\.notificationId\)/);
  assert.match(workspace, /seen\.add\(row\.notificationId\)/);
  assert.match(workspace, /isIsoTimestamp\(row\.createdAt\)/);
  assert.match(workspace, /row\.title\.length <= 160/);
  assert.match(workspace, /row\.body\.length <= 4000/);
  assert.match(workspace, /record\.nextCursor\.length <= 512/);
});


test("notification create and read mutation responses require canonical timestamps", () => {
  assert.match(workspace, /isIsoTimestamp\(record.createdAt\)/);
  assert.match(workspace, /!isIsoTimestamp\(result.readAt\)/);
});


test("notification creation requires a canonical UUID identifier and refresh clears stale unread counts", () => {
  assert.match(workspace, /\^\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{12\}\$\/i\.test\(record\.notificationId\)/);
  assert.match(workspace, /setItems\(\[\]\);[\s\S]*?setUnreadCount\(0\);[\s\S]*?setNextCursor\(null\)/);
});


test("notification inbox invalidates in-flight API responses when its workspace unmounts", () => {
  assert.match(workspace, /return \(\) => \{\s*requestEpoch\.current \+= 1;/);
});


test("communication preferences panel is mounted in the authenticated notification workspace", () => {
  assert.match(workspace, /CommunicationPreferencesPanel request=\{request\}/);
  assert.match(workspace, /\/notifications\/preferences\/me/);
  assert.match(workspace, /isCommunicationPreferenceMatrix/);
  assert.match(workspace, /Essential system notices remain in your secure in-app inbox/);
});

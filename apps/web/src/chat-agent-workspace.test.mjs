import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./ChatAgentWorkspace.tsx", import.meta.url), "utf8");

test("Chat Agent workspace is mounted on the governed agents route with tenant-bound state", () => {
  assert.match(app, /import ChatAgentWorkspace from "\.\/ChatAgentWorkspace"/);
  assert.match(app, /view==="agents"\?<><Heading view=\{view\}\/><ChatAgentWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\} stream=\{streamAgentEvents\}\/>/);
});

test("Chat Agent workspace uses authenticated conversation APIs and validates returned data", () => {
  assert.match(workspace, /"\/agent\/conversations\?limit=50&productId="/);
  assert.match(workspace, /"\/agent\/conversations"\s*,\s*\{\s*method:\s*"POST"/);
  assert.match(workspace, /"\/agent\/conversations\/"\s*\+\s*encodeURIComponent\(activeId\)\s*\+\s*"\/messages"/);
  assert.match(workspace, /isConversationList\(result\)/);
  assert.match(workspace, /isMessage\(result\)/);
  assert.match(workspace, /maxLength=\{16000\}/);
});

test("Chat Agent does not fabricate assistant output while provider execution is unavailable", () => {
  assert.match(workspace, /agent execution depends on provider and worker configuration/);
  assert.match(workspace, /does not simulate an AI response/);
  assert.match(workspace, /Waiting for the configured agent worker to process it/);
  assert.match(workspace, /Your message is saved\. Waiting for the configured agent worker to process it\./);
  assert.doesNotMatch(workspace, /Your message is saved and the configured ULMS AI provider has processed the request\./);
});

test("Chat Agent ignores stale message loads after conversation changes or polling cleanup", () => {
  assert.match(workspace, /Promise<Message\[\]>/);
  assert.match(workspace, /if \(current\) setMessages\(result\)/);
  assert.match(workspace, /return \(\) => \{ current = false; window\.clearInterval\(timer\); \}/);
  assert.match(workspace, /setMessages\(\[\]\);\s*void loadMessages\(activeId\)\.then/);
});


test("Chat Agent offers cancellation only for pending or processing user messages", () => {
  assert.match(workspace, /"cancelled"\]/);
  assert.match(workspace, /\/messages\/" \+ encodeURIComponent\(message\.id\) \+ "\/cancel"/);
  assert.match(workspace, /Cancel execution/);
  assert.match(workspace, /result\.status === "cancelled"/);
  assert.match(workspace, /Cancellation is cooperative/);
});

test("Chat Agent exposes a separately permission-gated human approval review panel", () => {
  assert.match(workspace, /"\/agent\/approvals\?limit=50"/);
  assert.match(workspace, /"\/agent\/approvals\/"\s*\+\s*encodeURIComponent\(approval\.id\)\s*\+\s*"\/decision"/);
  assert.match(workspace, /window\.confirm\(confirmation\)/);
  assert.match(workspace, /MFA required/);
  assert.match(workspace, /approval itself does not execute the action/);
  assert.match(workspace, /encodeURIComponent\(approval\.id\)\s*\+\s*"\/execute"/);
  assert.match(workspace, /learning\.assignment\.create_draft/);
  assert.match(workspace, /actionPreview/);
  assert.match(workspace, /isApprovalList\(result\)/);
});


test("Chat Agent exposes explicit opt-in memory controls beside human approval review", () => {
  assert.match(workspace, /request<unknown>\("\/agent\/memory"\)/);
  assert.match(workspace, /"\/agent\/memory\/preference"/);
  assert.match(workspace, /method:\s*"PUT"/);
  assert.match(workspace, /"\/agent\/memory"\s*,\s*\{/);
  assert.match(workspace, /"\/agent\/memory\/" \+ encodeURIComponent\(memoryId\)/);
  assert.match(workspace, /Enable saved memory/);
  assert.match(workspace, /Only entries you explicitly save are reused/);
  assert.match(workspace, /Turning memory off deletes all entries immediately/);
  assert.match(workspace, /Approval review is unavailable/);
});


test("Chat Agent reconnects to authenticated replayable message events after the latest loaded message", () => {
  assert.match(app, /function streamAgentEvents\(path: string, signal: AbortSignal/);
  assert.match(app, /headers\.set\("authorization","Bearer "\+token\)/);
  assert.match(app, /headers\.set\("x-tenant-id",tenantId\)/);
  assert.match(app, /accept: "text\/event-stream"/);
  assert.match(app, /MAX_AGENT_EVENT_BYTES = 131072/);
  assert.match(app, /dataBytes>MAX_AGENT_EVENT_BYTES/);
  assert.match(workspace, /streamStartCursor/);
  assert.match(workspace, /createdAt \+ "\|" \+ last\.id/);
  assert.match(workspace, /\/events/);
  assert.match(workspace, /data\.conversationId !== activeId/);
  assert.match(workspace, /controller\.abort\(\)/);
});


test("Chat Agent shows only authenticated personal provider token usage and does not estimate money", () => {
  assert.ok(workspace.includes("\"/agent/usage/mine?limit=50\""));
  assert.match(workspace, /isUsageSummary\(result\)/);
  assert.match(workspace, /My model usage/);
  assert.match(workspace, /Provider-reported token counts/);
  assert.match(workspace, /Monetary cost is not estimated/);
  assert.match(workspace, /usageSummary\.totals\.inputTokens/);
  assert.match(workspace, /usageSummary\.totals\.outputTokens/);
  assert.match(workspace, /usageSummary\.totals\.totalTokens/);
});


test("Chat Agent reports provider configuration and circuit state without claiming live reachability", () => {
  assert.match(workspace, /request<unknown>\("\/agent\/status"\)/);
  assert.match(workspace, /isAgentRuntimeStatus\(result\)/);
  assert.match(workspace, /runtimeStatus\.circuit\.state === "open"/);
  assert.match(workspace, /runtimeStatus\.circuit\.state === "half-open"/);
  assert.match(workspace, /Provider configuration:/);
  assert.match(workspace, /provider reachability not verified/);
  assert.match(workspace, /consecutive failures/);
  assert.match(workspace, /runtimeStatusError \? "unavailable" : "checking"/);
  assert.match(workspace, /Do not present an old successful poll as the current runtime state/);
  assert.match(workspace, /let latestRequest = 0/);
  assert.ok(workspace.includes("const requestId = ++latestRequest;"));
  assert.match(workspace, /requestId !== latestRequest/);
  assert.match(workspace, /requestId === latestRequest/);
  assert.match(workspace, /setRuntimeStatus\(null\);\s*setRuntimeStatusError\(/);
  assert.match(workspace, /configurationState: "configured" \| "unconfigured" \| "invalid"/);
  assert.match(workspace, /runtimeStatus\.configurationState === "invalid"/);
  assert.match(workspace, /invalid · check MAC or server runtime configuration/);
  assert.match(workspace, /Configuration status does not verify provider reachability, model-request success or worker health/);
  assert.doesNotMatch(workspace, /Provider availability:.*"available"/);
});


test("Chat Agent distinguishes an empty personal approval queue from a failed refresh", () => {
  assert.ok(workspace.includes('const [myApprovalError, setMyApprovalError] = useState("");'));
  assert.match(workspace, /setMyApprovalError\(reason instanceof Error \? reason\.message : "Unable to refresh your approval requests\."/);
  assert.match(workspace, /Previously loaded results are retained/);
  assert.match(workspace, /myApprovals\.length === 0 && !myApprovalError/);
  assert.match(workspace, /myApprovalLoading[\s\S]*Loading your approval requests/);
  assert.match(workspace, /approvalQueueLoading[\s\S]*Loading pending approvals/);
  assert.match(workspace, /finally\(\(\) => \{ if \(current\) setApprovalQueueLoading\(false\); \}\)/);
  assert.doesNotMatch(workspace, /loadMyApprovals\(\)\.catch\(\(\) => \{ if \(current\) setMyApprovals\(\[\]\); \}\)/);
});


test("Chat Agent preserves the last verified administrator approval queue after a refresh failure", () => {
  assert.match(workspace, /const \[approvalQueueStale, setApprovalQueueStale\] = useState\(false\)/);
  assert.match(workspace, /setApprovalQueueStale\(true\)/);
  assert.match(workspace, /Previously loaded results are retained; refresh before taking action/);
  assert.match(workspace, /disabled=\{approvalBusyId !== null \|\| approvalQueueStale\}/);
  assert.doesNotMatch(workspace, /setApprovals\(\[\]\);\s*setApprovalAccessError/);
  assert.match(workspace, /!approvalAccessError && <p className="muted">No pending approvals/);
});


test("Chat Agent composer exposes a live character count for the message limit", () => {
  assert.match(workspace, /id="agent-message-count" aria-live="polite"/);
  assert.ok(workspace.includes("{draft.length.toLocaleString()} / 16,000 characters"));
  assert.match(workspace, /maxLength=\{16000\}/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isMacSessionCurrent } from "./mac-session-contract.mjs";
test("accepts only the same non-empty verified session token",()=>{
 assert.equal(isMacSessionCurrent("token-a","token-a"),true);
 assert.equal(isMacSessionCurrent("token-a","token-b"),false);
 assert.equal(isMacSessionCurrent(undefined,undefined),false);
 assert.equal(isMacSessionCurrent("",""),false);
});

test("MAC authorization policy console resets state and rejects responses from prior sessions", async () => {
 const component = await readFile(new URL("./MacAuthorizationPolicyConsole.tsx", import.meta.url), "utf8");
 assert.match(component, /const sessionToken = useRef\(accessToken\)/);
 assert.match(component, /useEffect\(\(\) => \{/);
 assert.match(component, /setDraft\(initialDraft\)/);
 assert.match(component, /setApprovalId\(''\)/);
 assert.match(component, /setDecision\('APPROVED'\)/);
 assert.match(component, /isMacSessionCurrent\(expectedSession, sessionToken\.current\)/);
 assert.match(component, /credentials: 'omit'/);
 assert.match(component, /cache: 'no-store'/);
});

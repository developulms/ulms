import test from "node:test";
import assert from "node:assert/strict";
import { isMacSessionCurrent } from "./mac-session-contract.mjs";
test("accepts only the same non-empty verified session token",()=>{
 assert.equal(isMacSessionCurrent("token-a","token-a"),true);
 assert.equal(isMacSessionCurrent("token-a","token-b"),false);
 assert.equal(isMacSessionCurrent(undefined,undefined),false);
 assert.equal(isMacSessionCurrent("",""),false);
});

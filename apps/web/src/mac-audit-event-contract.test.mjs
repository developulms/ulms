import test from "node:test";
import assert from "node:assert/strict";
import { isMacAuditEventPage } from "./mac-audit-event-contract.mjs";
const event = {eventId:"evt-001",occurredAt:"2026-12-11T10:00:00.000Z",action:"tenant.provision",outcome:"SUCCESS",actorId:"admin-1",targetType:"tenant",targetId:"tenant-1",integrityVerified:true};
test("accepts bounded valid audit event pages", () => assert.equal(isMacAuditEventPage({items:[event],nextCursor:"cursor-2"}), true));
test("accepts empty final page", () => assert.equal(isMacAuditEventPage({items:[],nextCursor:null}), true));
test("rejects malformed pages, timestamps, outcomes, identity and duplicate IDs", () => {
  const cases = [null, {}, {items:"events"}, {items:Array(51).fill(event)},
    {items:[{...event,occurredAt:"yesterday"}]}, {items:[{...event,outcome:"UNKNOWN"}]},
    {items:[{...event,eventId:""}]}, {items:[event,event]}, {items:[event],nextCursor:{token:"x"}}];
  for (const bad of cases) assert.equal(isMacAuditEventPage(bad), false);
});
test("rejects oversized optional audit fields and non-string values", () => {
  assert.equal(isMacAuditEventPage({items:[{...event,actorId:"x".repeat(129)}]}), false);
  assert.equal(isMacAuditEventPage({items:[{...event,requestId:7}]}), false);
});

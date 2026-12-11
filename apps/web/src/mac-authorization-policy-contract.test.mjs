import test from "node:test";
import assert from "node:assert/strict";
import { isMacApprovalId, isMacApprovalReference, normalizeMacPolicyDraft } from "./mac-authorization-policy-contract.mjs";
const id="123e4567-e89b-42d3-a456-426614174000";
const draft={tenantId:" tenant-a ",id:" policy-1 ",effect:"ALLOW",action:" course.read ",resourceType:" course ",status:"ACTIVE",validFrom:"2026-01-01T00:00:00.000Z",validUntil:"2027-01-01T00:00:00.000Z"};
test("normalizes valid tenant-scoped policy identifiers and preserves bounded policy values",()=>{
 assert.deepEqual(normalizeMacPolicyDraft(draft),{...draft,tenantId:"tenant-a",id:"policy-1",action:"course.read",resourceType:"course"});
});
test("rejects empty or oversized required identifiers",()=>{
 for(const bad of [{...draft,tenantId:" "},{...draft,id:" "},{...draft,action:" "},{...draft,resourceType:" "},{...draft,tenantId:"x".repeat(129)}]) assert.throws(()=>normalizeMacPolicyDraft(bad));
});
test("rejects invalid effects, statuses and non-UTC timestamp formats",()=>{
 assert.throws(()=>normalizeMacPolicyDraft({...draft,effect:"MAYBE"}));
 assert.throws(()=>normalizeMacPolicyDraft({...draft,status:"PENDING"}));
 assert.throws(()=>normalizeMacPolicyDraft({...draft,validFrom:"2026-01-01"}));
});
test("requires valid ordered UTC ISO timestamps",()=>{
 assert.throws(()=>normalizeMacPolicyDraft({...draft,validFrom:"not-a-date"}));
 assert.throws(()=>normalizeMacPolicyDraft({...draft,validFrom:"2027-01-01T00:00:00.000Z"}));
});
test("approval references require a valid UUID",()=>{
 assert.equal(isMacApprovalId(id),true);
 assert.equal(isMacApprovalId("123e4567-e89b-42d3-a456-426614174000x"),false);
 assert.equal(isMacApprovalReference({approvalId:id}),true);
 assert.equal(isMacApprovalReference({approvalId:"bad"}),false);
});

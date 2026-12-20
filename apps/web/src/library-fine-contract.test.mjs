import test from "node:test";
import assert from "node:assert/strict";
import { isLibraryFineAssessment } from "./library-fine-contract.mjs";

const valid = {
  schemaVersion:1,loanId:"loan-1",itemId:"item-1",policyId:"fine-policy-1",
  dueAt:"2026-12-01T10:00:00.000Z",assessedAt:"2026-12-05T10:00:00.000Z",
  overdueDays:4,gracePeriodDays:0,dailyRateMinor:125,amountMinor:500,currency:"EUR",status:"assessed"
};

test("accepts authoritative fine assessment in integer minor currency units",()=>{
 assert.equal(isLibraryFineAssessment(valid),true);
 assert.equal(isLibraryFineAssessment({...valid,amountMinor:250}),true);
});
test("rejects malformed, non-UTC and chronologically invalid timestamps",()=>{
 assert.equal(isLibraryFineAssessment({...valid,dueAt:"2026-02-30T10:00:00.000Z"}),false);
 assert.equal(isLibraryFineAssessment({...valid,assessedAt:"2026-11-30T10:00:00.000Z"}),false);
 assert.equal(isLibraryFineAssessment({...valid,assessedAt:"2026-12-05T10:00:00Z"}),false);
});
test("rejects client-supplied ownership, ledger, waiver and unknown fields",()=>{
 for(const key of ["tenantId","patronId","studentId","accountId","ledgerEntryId","waivedBy","maximumFineMinor","extra"]){
  assert.equal(isLibraryFineAssessment({...valid,[key]:"forged"}),false,key);
 }
});
test("rejects invalid monetary values, currency and policy ranges",()=>{
 assert.equal(isLibraryFineAssessment({...valid,amountMinor:-1}),false);
 assert.equal(isLibraryFineAssessment({...valid,amountMinor:501}),false);
 assert.equal(isLibraryFineAssessment({...valid,dailyRateMinor:0}),false);
 assert.equal(isLibraryFineAssessment({...valid,gracePeriodDays:366}),false);
 assert.equal(isLibraryFineAssessment({...valid,currency:"eur"}),false);
 assert.equal(isLibraryFineAssessment({...valid,overdueDays:3}),false);
});
test("requires plain objects and exact schema",()=>{
 assert.equal(isLibraryFineAssessment(null),false);
 assert.equal(isLibraryFineAssessment([]),false);
 assert.equal(isLibraryFineAssessment({...valid,schemaVersion:2}),false);
 assert.equal(isLibraryFineAssessment({...valid,status:"waived"}),false);
});

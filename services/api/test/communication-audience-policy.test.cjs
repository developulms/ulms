const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeCommunicationAudience, isCommunicationRecipientIncluded } = require("../dist/communications/communication-audience-policy");
const base = { audienceId:"notice-1", tenantId:"university-a", version:1, createdBy:"publisher-1", include:{roleIds:["student"],cohortIds:["cohort-2026"]}, excludeUserIds:["student-9"] };
const recipient = (overrides={}) => ({tenantId:"university-a",userId:"student-1",membershipStatus:"active",roleIds:["student"],cohortIds:[],departmentIds:[],campusIds:[],...overrides});
test("normalizes, sorts and freezes selectors", () => { const a=normalizeCommunicationAudience({...base,include:{roleIds:["teacher","student"]}}); assert.deepEqual(a.include.roleIds,["student","teacher"]); assert.equal(Object.isFrozen(a.include),true); });
test("matches user, role, cohort, department and campus selectors", () => {
 assert.equal(isCommunicationRecipientIncluded(base,recipient()),true);
 assert.equal(isCommunicationRecipientIncluded({...base,include:{userIds:["student-1"]}},recipient({roleIds:[]})),true);
 assert.equal(isCommunicationRecipientIncluded({...base,include:{cohortIds:["cohort-2026"]}},recipient({roleIds:[],cohortIds:["cohort-2026"]})),true);
 assert.equal(isCommunicationRecipientIncluded({...base,include:{departmentIds:["science"]}},recipient({roleIds:[],departmentIds:["science"]})),true);
 assert.equal(isCommunicationRecipientIncluded({...base,include:{campusIds:["north"]}},recipient({roleIds:[],campusIds:["north"]})),true);
});
test("rejects cross-tenant and inactive memberships", () => {
 assert.equal(isCommunicationRecipientIncluded(base,recipient({tenantId:"university-b"})),false);
 assert.equal(isCommunicationRecipientIncluded(base,recipient({membershipStatus:"suspended"})),false);
 assert.equal(isCommunicationRecipientIncluded(base,recipient({membershipStatus:"revoked"})),false);
});
test("explicit exclusions override all positive selectors", () => { assert.equal(isCommunicationRecipientIncluded(base,recipient({userId:"student-9"})),false); });
test("tenant-wide targeting requires an independent approver", () => {
 const all={...base,include:{allActiveMembers:true},approval:{approvalId:"approval-1",approvedBy:"approver-2"}};
 assert.equal(isCommunicationRecipientIncluded(all,recipient({roleIds:[]})),true);
 assert.throws(()=>normalizeCommunicationAudience({...all,approval:undefined}),/independent approver/);
 assert.throws(()=>normalizeCommunicationAudience({...all,approval:{approvalId:"approval-1",approvedBy:"publisher-1"}}),/independent approver/);
});
test("rejects empty, mixed, duplicate and malformed selectors", () => {
 assert.throws(()=>normalizeCommunicationAudience({...base,include:{}}),/specific selectors/);
 assert.throws(()=>normalizeCommunicationAudience({...base,include:{allActiveMembers:true,roleIds:["student"]},approval:{approvalId:"a1",approvedBy:"admin-2"}}),/not both/);
 assert.throws(()=>normalizeCommunicationAudience({...base,include:{roleIds:["student","student"]}}),/duplicates/);
 assert.throws(()=>normalizeCommunicationAudience({...base,unexpected:true}),/unsupported fields/);
 assert.throws(()=>normalizeCommunicationAudience({...base,include:{roleIds:[""]}}),/valid identifier/);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateDigitalResourceAccess } = require("../dist/library/digital-resource-access-policy");
const license = overrides => ({ tenantId:"tenant-a", resourceId:"resource-1", status:"active",
  startsAt:1800000000000, endsAt:1800003600000, allowedActions:["view","download"],
  allowedAudience:["student","faculty"], maxConcurrentSessions:3, offlineAllowed:false, ...overrides });
const input = overrides => ({ trustedTenantId:"tenant-a", subjectId:"student-1", subjectRoles:["student"],
  resourceId:"resource-1", action:"view", activeSessions:0, now:1800000100000, ...overrides });
test("allows a tenant-bound role with an active licensed view right",()=>{
 assert.deepEqual(evaluateDigitalResourceAccess(license(),input()),{allowed:true,code:"DIGITAL_ACCESS_ALLOWED"});
});
test("rejects cross-tenant and cross-resource access",()=>{
 assert.equal(evaluateDigitalResourceAccess(license(),input({trustedTenantId:"tenant-b"})).code,"DIGITAL_ACCESS_TENANT_MISMATCH");
 assert.equal(evaluateDigitalResourceAccess(license(),input({resourceId:"resource-2"})).code,"DIGITAL_ACCESS_RESOURCE_MISMATCH");
});
test("rejects suspended and revoked licenses",()=>{
 for(const status of ["suspended","revoked"]) assert.equal(evaluateDigitalResourceAccess(license({status}),input()).code,"DIGITAL_ACCESS_LICENSE_INACTIVE");
});
test("enforces the half-open license validity window",()=>{
 assert.equal(evaluateDigitalResourceAccess(license(),input({now:1799999999999})).code,"DIGITAL_ACCESS_OUTSIDE_LICENSE_WINDOW");
 assert.equal(evaluateDigitalResourceAccess(license(),input({now:1800003600000})).code,"DIGITAL_ACCESS_OUTSIDE_LICENSE_WINDOW");
});
test("rejects actions not granted by the license",()=>{
 assert.equal(evaluateDigitalResourceAccess(license(),input({action:"offline"})).code,"DIGITAL_ACCESS_ACTION_NOT_LICENSED");
});
test("enforces the licensed audience",()=>{
 assert.equal(evaluateDigitalResourceAccess(license(),input({subjectRoles:["visitor"]})).code,"DIGITAL_ACCESS_AUDIENCE_DENIED");
});
test("enforces concurrent session ceilings",()=>{
 assert.equal(evaluateDigitalResourceAccess(license(),input({activeSessions:3})).code,"DIGITAL_ACCESS_CONCURRENCY_LIMIT");
});
test("requires explicit offline rights even when other access rights exist",()=>{
 assert.equal(evaluateDigitalResourceAccess(license({allowedActions:["view","offline"]}),input({action:"offline"})).code,"DIGITAL_ACCESS_OFFLINE_NOT_LICENSED");
 assert.deepEqual(evaluateDigitalResourceAccess(license({allowedActions:["view","offline"],offlineAllowed:true}),input({action:"offline"})),{allowed:true,code:"DIGITAL_ACCESS_ALLOWED"});
});
test("fails closed for malformed license and request metadata",()=>{
 assert.equal(evaluateDigitalResourceAccess(license({maxConcurrentSessions:0}),input()).code,"DIGITAL_ACCESS_LICENSE_INVALID");
 assert.equal(evaluateDigitalResourceAccess(license({allowedActions:["view","view"]}),input()).code,"DIGITAL_ACCESS_LICENSE_INVALID");
 assert.equal(evaluateDigitalResourceAccess(license(),input({subjectRoles:[]})).code,"DIGITAL_ACCESS_INPUT_INVALID");
 assert.equal(evaluateDigitalResourceAccess(license(),input({activeSessions:-1})).code,"DIGITAL_ACCESS_INPUT_INVALID");
});

const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException,ConflictException,ForbiddenException}=require("@nestjs/common");
const {createApiCredentialRecord,evaluateApiCredentialUse,revokeApiCredential}=require("../dist/developer/api-credential-policy");
const tenant="tenant-a",registeredScopes=["courses:read","grades:read"],hash="a".repeat(64),wrongHash="b".repeat(64);
const actor=(permission="developer.api_credential.manage",scope="tenant")=>({actorId:"developer-admin",permission,scope});
const input=(overrides={})=>({credentialId:"credential-001",ownerId:"application-001",scope:{kind:"tenant",tenantId:tenant},environment:"development",keyPrefix:"ulms_test_ABC123",credentialHash:hash,scopes:["courses:read","grades:read"],quota:{requests:10,windowSeconds:60},idempotencyKey:"credential-key-0001",issuedAt:"2026-12-22T10:00:00.000Z",expiresAt:"2027-01-22T10:00:00.000Z",...overrides});
const record=()=>createApiCredentialRecord(input(),tenant,actor(),registeredScopes);
const context=(overrides={})=>({tenantId:tenant,environment:"development",requestedScope:"courses:read",platformAccess:false,now:"2026-12-22T10:00:30.000Z",...overrides});
const usage=(overrides={})=>({windowStartedAt:"2026-12-22T10:00:00.000Z",requestsUsed:2,...overrides});

test("creates immutable tenant-scoped metadata without storing raw API secrets",()=>{const value=record();assert.equal(value.tenantId,tenant);assert.equal(value.status,"active");assert.equal(value.version,1);assert.equal(value.credentialHash,hash);assert.equal("secret" in value,false);assert.equal(Object.isFrozen(value),true);assert.equal(Object.isFrozen(value.scopes),true);assert.equal(Object.isFrozen(value.quota),true);});
test("rejects untrusted scope, raw-secret fields, invalid hashes, duplicate scopes and unbounded quota",()=>{assert.throws(()=>createApiCredentialRecord(input({secret:"plaintext"}),tenant,actor(),registeredScopes),BadRequestException);assert.throws(()=>createApiCredentialRecord(input({scope:{kind:"tenant",tenantId:"tenant-b"}}),tenant,actor(),registeredScopes),ForbiddenException);assert.throws(()=>createApiCredentialRecord(input({credentialHash:"not-a-hash"}),tenant,actor(),registeredScopes),BadRequestException);assert.throws(()=>createApiCredentialRecord(input({scopes:["courses:read","courses:read"]}),tenant,actor(),registeredScopes),BadRequestException);assert.throws(()=>createApiCredentialRecord(input({quota:{requests:0,windowSeconds:60}}),tenant,actor(),registeredScopes),BadRequestException);});
test("requires explicit developer permission and environment-matched non-secret prefix",()=>{assert.throws(()=>createApiCredentialRecord(input(),tenant,actor("other.permission"),registeredScopes),ForbiddenException);assert.throws(()=>createApiCredentialRecord(input({environment:"production"}),tenant,actor(),registeredScopes),BadRequestException);});
test("authorizes matching tenant, environment, scope, hash, validity and quota",()=>{const decision=evaluateApiCredentialUse(record(),context(),hash,usage(),registeredScopes);assert.equal(decision.allowed,true);assert.equal(decision.reason,"allowed");assert.equal(decision.remaining,7);assert.equal(decision.windowResetsAt,"2026-12-22T10:01:00.000Z");});
test("denies wrong hash, tenant, environment, scope, revoked and expired credentials",()=>{const credential=record();assert.equal(evaluateApiCredentialUse(credential,context(),wrongHash,usage(),registeredScopes).reason,"invalid_credential");assert.equal(evaluateApiCredentialUse(credential,context({tenantId:"tenant-b"}),hash,usage(),registeredScopes).reason,"tenant_denied");assert.equal(evaluateApiCredentialUse(credential,context({environment:"production"}),hash,usage(),registeredScopes).reason,"environment_denied");assert.equal(evaluateApiCredentialUse(credential,context({requestedScope:"finance:refund"}),hash,usage(),registeredScopes).reason,"scope_denied");assert.equal(evaluateApiCredentialUse(credential,context({now:"2027-02-01T00:00:00.000Z"}),hash,usage(),registeredScopes).reason,"expired");const revoked=revokeApiCredential(credential,tenant,actor("developer.api_credential.revoke"),{expectedVersion:1,revokedAt:"2026-12-22T10:01:00.000Z",reason:"Application owner requested revocation"});assert.equal(evaluateApiCredentialUse(revoked,context(),hash,usage(),registeredScopes).reason,"revoked");});
test("enforces quota snapshots and resets an elapsed fixed window",()=>{const credential=record();assert.equal(evaluateApiCredentialUse(credential,context(),hash,usage({requestsUsed:10}),registeredScopes).reason,"quota_exceeded");const reset=evaluateApiCredentialUse(credential,context({now:"2026-12-22T10:01:00.000Z"}),hash,usage({requestsUsed:10}),registeredScopes);assert.equal(reset.allowed,true);assert.equal(reset.remaining,9);assert.equal(reset.windowResetsAt,"2026-12-22T10:02:00.000Z");const later=evaluateApiCredentialUse(credential,context({now:"2026-12-22T10:02:30.000Z"}),hash,usage({requestsUsed:10}),registeredScopes);assert.equal(later.allowed,true);assert.equal(later.windowResetsAt,"2026-12-22T10:03:00.000Z");});
test("supports platform-only credentials without tenant access",()=>{const platform=createApiCredentialRecord(input({scope:{kind:"platform",tenantId:null}}),null,actor("developer.api_credential.manage","platform"),registeredScopes);const decision=evaluateApiCredentialUse(platform,context({tenantId:null,platformAccess:true}),hash,usage(),registeredScopes);assert.equal(decision.allowed,true);assert.equal(evaluateApiCredentialUse(platform,context({tenantId:tenant,platformAccess:false}),hash,usage(),registeredScopes).reason,"tenant_denied");});
test("revocation requires matching scope, fresh version and reason",()=>{const credential=record();assert.throws(()=>revokeApiCredential(credential,"tenant-b",actor("developer.api_credential.revoke"),{expectedVersion:1,revokedAt:"2026-12-22T10:01:00.000Z",reason:"Owner requested revocation"}),ForbiddenException);assert.throws(()=>revokeApiCredential(credential,tenant,actor("developer.api_credential.revoke"),{expectedVersion:2,revokedAt:"2026-12-22T10:01:00.000Z",reason:"Owner requested revocation"}),ConflictException);assert.throws(()=>revokeApiCredential(credential,tenant,actor("developer.api_credential.revoke"),{expectedVersion:1,revokedAt:"2026-12-22T10:01:00.000Z",reason:" "}),BadRequestException);});

test("fails closed for malformed stored credentials and untrusted request context",()=>{
 const credential=record();
 assert.throws(()=>evaluateApiCredentialUse({...credential,environment:"production"},context(),hash,usage(),registeredScopes),BadRequestException);
 assert.throws(()=>evaluateApiCredentialUse(credential,context({platformAccess:"false"}),hash,usage(),registeredScopes),BadRequestException);
 assert.throws(()=>evaluateApiCredentialUse(credential,context({tenantId:{}}),hash,usage(),registeredScopes),BadRequestException);
 const revoked=revokeApiCredential(credential,tenant,actor("developer.api_credential.revoke"),{expectedVersion:1,revokedAt:"2026-12-22T10:01:00.000Z",reason:"Application owner requested revocation"});
 const {revokedAt,revokedBy,revocationReason,...incomplete}=revoked;
 assert.throws(()=>evaluateApiCredentialUse(incomplete,context(),hash,usage(),registeredScopes),BadRequestException);
});

test("rejects unregistered scopes and credentials containing a scope removed from the trusted registry",()=>{
 assert.throws(()=>createApiCredentialRecord(input({scopes:["platform:root"]}),tenant,actor(),registeredScopes),BadRequestException);
 assert.equal(evaluateApiCredentialUse(record(),context(),hash,usage(),["courses:read"]).reason,"scope_denied");
 const unknownRoute=evaluateApiCredentialUse(record(),context({requestedScope:"platform:root"}),hash,usage(),[...registeredScopes,"platform:root"]);
 assert.equal(unknownRoute.reason,"scope_denied");
});
test("rejects revocation timestamps that predate credential issuance",()=>{
 const credential=record();
 assert.throws(()=>revokeApiCredential(credential,tenant,actor("developer.api_credential.revoke"),{
  expectedVersion:1,revokedAt:"2026-12-21T23:59:59.000Z",reason:"Application owner requested revocation"
 }),BadRequestException);
});

test("rejects sparse and accessor-backed scope arrays without executing getters",()=>{
 const sparse=[];sparse.length=1;
 assert.throws(()=>createApiCredentialRecord(input({scopes:sparse}),tenant,actor(),registeredScopes),BadRequestException);
 let invoked=false;const accessor=[];
 Object.defineProperty(accessor,"0",{enumerable:true,get(){invoked=true;return "courses:read";}});accessor.length=1;
 assert.throws(()=>createApiCredentialRecord(input({scopes:accessor}),tenant,actor(),registeredScopes),BadRequestException);
 assert.equal(invoked,false);
 const nonEnumerable={...input()};
 Object.defineProperty(nonEnumerable,"ownerId",{value:"application-001",enumerable:false});
 assert.throws(()=>createApiCredentialRecord(nonEnumerable,tenant,actor(),registeredScopes),BadRequestException);
 const symbolField={...input()};symbolField[Symbol("unexpected")]=true;
 assert.throws(()=>createApiCredentialRecord(symbolField,tenant,actor(),registeredScopes),BadRequestException);
});

test("rejects sparse stored scopes and malformed registry snapshots",()=>{
 const credential=record();
 assert.throws(()=>evaluateApiCredentialUse({...credential,scopes:new Array(1)},context(),hash,usage(),registeredScopes),BadRequestException);
 assert.throws(()=>evaluateApiCredentialUse(credential,context(),hash,usage(),[]),BadRequestException);
 const sparseRegistry=[];sparseRegistry.length=1;
 assert.throws(()=>evaluateApiCredentialUse(credential,context(),hash,usage(),sparseRegistry),BadRequestException);
});


test("rejects proxy-backed credential records and scope arrays before invoking traps",()=>{
 let invoked=false;
 const proxyInput=new Proxy(input(),{get(){invoked=true;throw new Error("credential get trap must not execute");},ownKeys(){invoked=true;throw new Error("credential ownKeys trap must not execute");}});
 assert.throws(()=>createApiCredentialRecord(proxyInput,tenant,actor(),registeredScopes),BadRequestException);
 assert.equal(invoked,false);
 const proxyScope=new Proxy({kind:"tenant",tenantId:tenant},{getOwnPropertyDescriptor(){invoked=true;throw new Error("scope descriptor trap must not execute");}});
 assert.throws(()=>createApiCredentialRecord(input({scope:proxyScope}),tenant,actor(),registeredScopes),BadRequestException);
 assert.equal(invoked,false);
 const proxyScopes=new Proxy(["courses:read","grades:read"],{get(){invoked=true;throw new Error("scopes get trap must not execute");}});
 assert.throws(()=>createApiCredentialRecord(input({scopes:proxyScopes}),tenant,actor(),registeredScopes),BadRequestException);
 assert.equal(invoked,false);
});

const test=require("node:test"),assert=require("node:assert/strict");
const {createPlatformConfigRevision,evaluatePlatformConfigPublication}=require("../dist/platform-admin/platform-configuration-policy");
const now=new Date("2026-12-21T12:00:00.000Z");
const base={configSetId:"platform-runtime",revisionId:"rev-001",revision:1,scope:{kind:"platform",tenantId:null},environment:"preview",vercelTeamRef:"team_ulms",vercelProjectRef:"ulms-web",actorId:"operator-1",changedAt:"2026-12-21T11:00:00.000Z",reason:"Configure approved preview deployment",values:[{key:"PUBLIC_APP_URL",kind:"public",value:"https://preview.example.edu"},{key:"MONGO_URI",kind:"secret-reference",secretReference:"secret://platform/mongodb-uri"}]};
test("creates immutable metadata-only revision and safe Vercel sync intent",()=>{const r=createPlatformConfigRevision(base,now);assert(Object.isFrozen(r));assert(Object.isFrozen(r.values));const result=evaluatePlatformConfigPublication(base,now);assert.equal(result.allowed,true);assert.equal(result.syncIntent.vercelProjectRef,"ulms-web");assert.equal(result.syncIntent.vercelTeamRef,"team_ulms");assert.equal(result.syncIntent.containsSecretReferences,true);assert.deepEqual(result.syncIntent.keys,["PUBLIC_APP_URL","MONGO_URI"]);assert.equal(JSON.stringify(result).includes("mongodb://"),false);});
test("rejects raw values for secret-like keys and raw credential fields",()=>{assert.throws(()=>createPlatformConfigRevision({...base,values:[{key:"STRIPE_SECRET_KEY",kind:"public",value:"sk_live_raw"}]},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,values:[{key:"API_TOKEN",kind:"secret-reference",secretReference:"not-a-secret-ref"}]},now),/invalid/);});
test("requires explicit approval by a different actor for production",()=>{const production={...base,environment:"production",approverId:"operator-2",approvedAt:"2026-12-21T11:30:00.000Z"};assert.equal(evaluatePlatformConfigPublication({...production,approverId:undefined,approvedAt:undefined},now).reason,"APPROVAL_REQUIRED");assert.equal(evaluatePlatformConfigPublication({...production,approverId:"operator-1"},now).reason,"APPROVAL_REQUIRED");assert.equal(evaluatePlatformConfigPublication(production,now).allowed,true);});
test("rejects duplicate keys, unsafe names, excessive values and invalid revision chronology",()=>{assert.throws(()=>createPlatformConfigRevision({...base,values:[base.values[0],base.values[0]]},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,values:[{key:"bad-key",kind:"public",value:"x"}]},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,revision:0},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,changedAt:"2026-12-21T13:00:00.000Z"},now),/invalid/);});
test("enforces tenant scope and versioned secret references",()=>{assert.throws(()=>createPlatformConfigRevision({...base,scope:{kind:"tenant",tenantId:"../tenant"}},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,values:[{key:"MONGO_URI",kind:"secret-reference",secretReference:"secret://../raw"}]},now),/invalid/);assert.throws(()=>createPlatformConfigRevision({...base,values:[{key:"PUBLIC_APP_URL",kind:"public",value:"x".repeat(2049)}]},now),/invalid/);});

test("rejects unknown fields and caller-supplied secret properties at every revision boundary",()=>{
 assert.throws(()=>createPlatformConfigRevision({...base,rawSecret:"do-not-copy"},now),/invalid/);
 assert.throws(()=>createPlatformConfigRevision({...base,scope:{kind:"platform",tenantId:null,rawCredential:"x"}},now),/invalid/);
 assert.throws(()=>createPlatformConfigRevision({...base,values:[{...base.values[0],rawValue:"x"}]},now),/invalid/);
});
test("rejects accessor-backed and sparse untrusted configuration data without evaluating accessors",()=>{
 let invoked=false;const unsafe={...base};
 Object.defineProperty(unsafe,"actorId",{enumerable:true,get(){invoked=true;return "operator-1";}});
 assert.throws(()=>createPlatformConfigRevision(unsafe,now),/invalid/);assert.equal(invoked,false);
 assert.throws(()=>createPlatformConfigRevision({...base,values:[base.values[0],,base.values[1]]},now),/invalid/);
});
test("returns only an explicit immutable revision schema",()=>{
 const revision=createPlatformConfigRevision(base,now);
 assert.deepEqual(Object.keys(revision).sort(),["actorId","changedAt","configSetId","environment","reason","revision","revisionId","scope","values","vercelProjectRef","vercelTeamRef"].sort());
 assert.equal(Object.isFrozen(revision.scope),true);assert.equal(Object.isFrozen(revision.values[0]),true);
});

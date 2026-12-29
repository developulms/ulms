const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException}=require("@nestjs/common");
const {createPaymentIntent,bindProviderPaymentReference,applyVerifiedPaymentEvent}=require("../dist/finance/payment-event-policy");
const tenant="tenant-a";
const intentInput=(overrides={})=>({intentId:"intent-001",studentAccountId:"student-account-001",providerId:"provider-x",providerAccountRef:"merchant-account-a",amountMinor:12500,currency:"EUR",idempotencyKey:"billing-intent-001",purposeRef:"invoice-001",createdBy:"student-001",createdAt:"2026-12-01T10:00:00.000Z",expiresAt:"2026-12-02T10:00:00.000Z",...overrides});
const intent=()=>bindProviderPaymentReference(createPaymentIntent(intentInput(),tenant),tenant,{providerPaymentRef:"provider-payment-001"});
const event=(overrides={})=>({providerEventId:"provider-event-001",providerPaymentRef:"provider-payment-001",eventType:"authorized",amountMinor:12500,currency:"EUR",occurredAt:"2026-12-01T10:05:00.000Z",receivedAt:"2026-12-01T10:05:01.000Z",...overrides});
const proof=(overrides={})=>({outcome:"verified",providerId:"provider-x",providerAccountRef:"merchant-account-a",providerEventId:"provider-event-001",providerPaymentRef:"provider-payment-001",verificationId:"verification-001",method:"webhook-signature",verifiedAt:"2026-12-01T10:05:00.500Z",...overrides});

test("creates a frozen tenant-bound pending intent without accepting client tenant scope",()=>{const p=createPaymentIntent(intentInput(),tenant);assert.equal(p.tenantId,tenant);assert.equal(p.status,"pending");assert.equal(p.events.length,0);assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.events));assert.throws(()=>createPaymentIntent({...intentInput(),tenantId:"tenant-b"},tenant),BadRequestException);});
test("rejects malformed intent identity, money, currency, idempotency and timestamps",()=>{for(const change of [{intentId:""},{studentAccountId:"../other"},{amountMinor:0},{amountMinor:1.5},{currency:"eur"},{currency:"ZZZ"},{idempotencyKey:"short"},{createdAt:"tomorrow"},{expiresAt:"2026-11-30T00:00:00.000Z"},{extra:true}])assert.throws(()=>createPaymentIntent(intentInput(change),tenant),BadRequestException);});
test("binds the provider reference once and only within the trusted tenant",()=>{const p=createPaymentIntent(intentInput(),tenant);const bound=bindProviderPaymentReference(p,tenant,{providerPaymentRef:"provider-payment-001"});assert.equal(bound.providerPaymentRef,"provider-payment-001");assert.ok(Object.isFrozen(bound));assert.throws(()=>bindProviderPaymentReference(bound,tenant,{providerPaymentRef:"other"}),BadRequestException);assert.throws(()=>bindProviderPaymentReference(p,"tenant-b",{providerPaymentRef:"provider-payment-001"}),BadRequestException);});
test("accepts a verified authorization then capture and freezes event history",()=>{const p=intent();const authorized=applyVerifiedPaymentEvent(p,event(),tenant,proof());const captured=applyVerifiedPaymentEvent(authorized,event({providerEventId:"provider-event-002",eventType:"captured",occurredAt:"2026-12-01T10:06:00.000Z",receivedAt:"2026-12-01T10:06:01.000Z"}),tenant,proof({providerEventId:"provider-event-002",verificationId:"verification-002",verifiedAt:"2026-12-01T10:06:00.500Z"}));assert.equal(authorized.status,"authorized");assert.equal(captured.status,"captured");assert.equal(captured.events.length,2);assert.ok(Object.isFrozen(captured.events)&&Object.isFrozen(captured.events[1]));});
test("accepts direct capture but never trusts a browser/client success flag",()=>{const p=intent();const captured=applyVerifiedPaymentEvent(p,event({eventType:"captured"}),tenant,proof());assert.equal(captured.status,"captured");assert.throws(()=>applyVerifiedPaymentEvent(p,{...event(),verified:true},tenant,proof()),BadRequestException);});
test("rejects mismatched provider, event, payment reference, amount and currency",()=>{const p=intent();for(const [e,v] of [[event(),proof({providerId:"provider-y"})],[event(),proof({providerAccountRef:"merchant-b"})],[event(),proof({providerEventId:"other-event"})],[event(),proof({providerPaymentRef:"other-payment"})],[event({providerPaymentRef:"other-payment"}),proof()],[event({amountMinor:12501}),proof()],[event({currency:"USD"}),proof()]])assert.throws(()=>applyVerifiedPaymentEvent(p,e,tenant,v),BadRequestException);});
test("requires trusted verified evidence and rejects duplicate provider events",()=>{const p=intent();assert.throws(()=>applyVerifiedPaymentEvent(p,event(),tenant,proof({outcome:"unverified"})),BadRequestException);const first=applyVerifiedPaymentEvent(p,event(),tenant,proof());assert.throws(()=>applyVerifiedPaymentEvent(first,event(),tenant,proof()),BadRequestException);});
test("enforces monotonic event transitions and terminal states",()=>{const p=intent();const failed=applyVerifiedPaymentEvent(p,event({eventType:"failed"}),tenant,proof());assert.equal(failed.status,"failed");assert.throws(()=>applyVerifiedPaymentEvent(failed,event({providerEventId:"event-2",eventType:"captured"}),tenant,proof({providerEventId:"event-2",verificationId:"verification-2"})),BadRequestException);const authorized=applyVerifiedPaymentEvent(p,event(),tenant,proof());assert.throws(()=>applyVerifiedPaymentEvent(authorized,event({providerEventId:"event-3",eventType:"cancelled"}),tenant,proof({providerEventId:"event-3",verificationId:"verification-3"})),BadRequestException);});
test("rejects future event/verification timestamps and cross-tenant processing",()=>{const p=intent();assert.throws(()=>applyVerifiedPaymentEvent(p,event({occurredAt:"2026-12-01T10:06:00.000Z"}),tenant,proof()),BadRequestException);assert.throws(()=>applyVerifiedPaymentEvent(p,event(),"tenant-b",proof()),BadRequestException);});
test("requires provider reference before applying events",()=>{const p=createPaymentIntent(intentInput(),tenant);assert.throws(()=>applyVerifiedPaymentEvent(p,event(),tenant,proof()),BadRequestException);});
test("rejects verified payment events that predate intent creation or occur after expiry",()=>{const p=intent();assert.throws(()=>applyVerifiedPaymentEvent(p,event({occurredAt:"2026-12-01T09:59:59.999Z",receivedAt:"2026-12-01T10:00:00.000Z"}),tenant,proof({verifiedAt:"2026-12-01T10:00:00.000Z"})),BadRequestException);assert.throws(()=>applyVerifiedPaymentEvent(p,event({occurredAt:"2026-12-02T10:00:00.001Z",receivedAt:"2026-12-02T10:00:01.000Z"}),tenant,proof({verifiedAt:"2026-12-02T10:00:00.500Z"})),BadRequestException);});
test("accepts delayed delivery when the provider event occurred inside the intent validity window",()=>{const p=intent();const delayed=applyVerifiedPaymentEvent(p,event({occurredAt:"2026-12-02T09:59:59.000Z",receivedAt:"2026-12-02T10:05:00.000Z"}),tenant,proof({verifiedAt:"2026-12-02T10:04:59.000Z"}));assert.equal(delayed.status,"authorized");assert.equal(delayed.events[0].occurredAt,"2026-12-02T09:59:59.000Z");});

test("rejects Proxy-backed current payment intents before reading their properties",()=>{
  let trapCalls=0;
  const hostile=new Proxy(intent(),{
    get(){trapCalls++;throw new Error("current intent get trap");},
    getPrototypeOf(){trapCalls++;throw new Error("current intent prototype trap");},
    ownKeys(){trapCalls++;throw new Error("current intent keys trap");}
  });
  assert.throws(()=>bindProviderPaymentReference(hostile,tenant,{providerPaymentRef:"provider-payment-002"}),BadRequestException);
  assert.throws(()=>applyVerifiedPaymentEvent(hostile,event(),tenant,proof()),BadRequestException);
  assert.equal(trapCalls,0);
});
test("rejects accessor-backed and inherited current payment intent state without invoking getters",()=>{
  let getterCalls=0;
  const accessor={...intent()};
  Object.defineProperty(accessor,"tenantId",{enumerable:true,get(){getterCalls++;return tenant;}});
  assert.throws(()=>bindProviderPaymentReference(accessor,tenant,{providerPaymentRef:"provider-payment-002"}),BadRequestException);
  const inherited=Object.assign(Object.create({privileged:true}),intent());
  assert.throws(()=>applyVerifiedPaymentEvent(inherited,event(),tenant,proof()),BadRequestException);
  assert.equal(getterCalls,0);
});

test("rejects Proxy-backed intent, event and verification records without invoking traps",()=>{
  let trapCalls=0;
  const hostile=value=>new Proxy(value,{getPrototypeOf(){trapCalls++;throw new Error("prototype trap");},ownKeys(){trapCalls++;throw new Error("keys trap");},getOwnPropertyDescriptor(){trapCalls++;throw new Error("descriptor trap");}});
  assert.throws(()=>createPaymentIntent(hostile(intentInput()),tenant),BadRequestException);
  assert.throws(()=>bindProviderPaymentReference(createPaymentIntent(intentInput(),tenant),tenant,hostile({providerPaymentRef:"provider-payment-001"})),BadRequestException);
  assert.throws(()=>applyVerifiedPaymentEvent(intent(),hostile(event()),tenant,proof()),BadRequestException);
  assert.throws(()=>applyVerifiedPaymentEvent(intent(),event(),tenant,hostile(proof())),BadRequestException);
  assert.equal(trapCalls,0);
});
test("rejects accessor, symbol and non-enumerable record fields without invoking getters",()=>{
  let getterCalls=0;
  const accessor=intentInput();
  Object.defineProperty(accessor,"intentId",{enumerable:true,get(){getterCalls++;return "intent-001";}});
  const symbolField={...intentInput(),[Symbol("hidden")]:true};
  const nonEnumerable={...intentInput()};
  Object.defineProperty(nonEnumerable,"hidden",{value:true,enumerable:false});
  assert.throws(()=>createPaymentIntent(accessor,tenant),BadRequestException);
  assert.throws(()=>createPaymentIntent(symbolField,tenant),BadRequestException);
  assert.throws(()=>createPaymentIntent(nonEnumerable,tenant),BadRequestException);
  assert.equal(getterCalls,0);
});
test("rejects Proxy-backed, sparse, accessor and decorated payment event history",()=>{
  let trapCalls=0,getterCalls=0;
  const proxyEvents=new Proxy([],{get(){trapCalls++;throw new Error("array get trap");},ownKeys(){trapCalls++;throw new Error("array keys trap");}});
  const base=intent();
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:proxyEvents},event(),tenant,proof()),BadRequestException);
  const sparse=[];sparse.length=1;
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:sparse},event(),tenant,proof()),BadRequestException);
  const accessor=[{providerEventId:"prior-event"}];
  Object.defineProperty(accessor,"0",{enumerable:true,get(){getterCalls++;return {providerEventId:"prior-event"};}});
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:accessor},event(),tenant,proof()),BadRequestException);
  const decorated=[];decorated.extra="unexpected";
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:decorated},event(),tenant,proof()),BadRequestException);
  assert.equal(trapCalls,0);
  assert.equal(getterCalls,0);
});

test("rejects revoked Proxy records and event arrays as controlled policy errors",()=>{
  const revokedRecord=Proxy.revocable(intentInput(),{});
  revokedRecord.revoke();
  assert.throws(()=>createPaymentIntent(revokedRecord.proxy,tenant),BadRequestException);
  const revokedArray=Proxy.revocable([],{});
  revokedArray.revoke();
  const base=intent();
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:revokedArray.proxy},event(),tenant,proof()),BadRequestException);
});


test("detaches and freezes every prior payment event history entry",()=>{
  const first=applyVerifiedPaymentEvent(intent(),event(),tenant,proof());
  const mutablePrior={...first.events[0]};
  const supplied={...first,events:[mutablePrior]};
  const next=applyVerifiedPaymentEvent(supplied,event({providerEventId:"provider-event-002",eventType:"captured",occurredAt:"2026-12-01T10:06:00.000Z",receivedAt:"2026-12-01T10:06:01.000Z"}),tenant,proof({providerEventId:"provider-event-002",verificationId:"verification-002",verifiedAt:"2026-12-01T10:06:00.500Z"}));
  mutablePrior.providerEventId="tampered-after-validation";
  mutablePrior.eventType="failed";
  assert.equal(next.events[0].providerEventId,"provider-event-001");
  assert.equal(next.events[0].eventType,"authorized");
  assert.equal(Object.isFrozen(next.events[0]),true);
});

test("rejects malformed or duplicate pre-existing payment event history",()=>{
  const base=intent();
  const validEvent={providerEventId:"provider-event-001",providerPaymentRef:"provider-payment-001",eventType:"authorized",amountMinor:12500,currency:"EUR",occurredAt:"2026-12-01T10:01:00.000Z",receivedAt:"2026-12-01T10:01:01.000Z",verificationId:"verification-prior-001",verificationMethod:"webhook-signature",verifiedAt:"2026-12-01T10:01:00.500Z"};
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:[validEvent]},event(),tenant,proof()),BadRequestException);
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:[validEvent,{...validEvent}]},event(),tenant,proof()),/duplicate provider event IDs/i);
  const accessor={...validEvent};
  Object.defineProperty(accessor,"verificationId",{enumerable:true,get(){throw new Error("history getter executed");}});
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:[accessor]},event(),tenant,proof()),BadRequestException);
});

test("rejects prior history entries with invalid payment semantics and revoked entry proxies",()=>{
  const base=intent();
  const prior={providerEventId:"provider-event-prior",providerPaymentRef:"provider-payment-001",eventType:"authorized",amountMinor:12500,currency:"EUR",occurredAt:"2026-12-01T10:04:59.000Z",receivedAt:"2026-12-01T10:05:00.000Z",verificationId:"verification-prior",verificationMethod:"webhook-signature",verifiedAt:"2026-12-01T10:04:59.500Z"};
  const invalid=[
    {...prior,eventType:"settled"},
    {...prior,amountMinor:0},
    {...prior,currency:"ZZZ"},
    {...prior,occurredAt:"not-a-date"},
    {...prior,occurredAt:"2026-12-01T10:05:02.000Z"},
    {...prior,verifiedAt:"2026-12-01T10:05:02.000Z"},
    {...prior,verificationMethod:"untrusted"},
    {...prior,verificationId:""}
  ];
  for(const entry of invalid) assert.throws(()=>applyVerifiedPaymentEvent({...base,events:[entry]},event(),tenant,proof()),BadRequestException);
  const revoked=Proxy.revocable(prior,{});
  revoked.revoke();
  assert.throws(()=>applyVerifiedPaymentEvent({...base,events:[revoked.proxy]},event(),tenant,proof()),BadRequestException);
});

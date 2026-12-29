const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException}=require("@nestjs/common");
const {createRefundRequest,reviewRefundRequest,markRefundSubmitted,applyVerifiedRefundEvent}=require("../dist/finance/refund-policy");
const tenant="tenant-a",actor="finance-maker",reviewer="finance-checker";
const payment=()=>({tenantId:tenant,intentId:"payment-001",studentAccountId:"account-001",providerId:"provider-a",providerAccountRef:"merchant-a",providerPaymentRef:"provider-payment-001",amountMinor:10000,currency:"EUR",status:"captured",events:[{eventType:"captured",providerEventId:"event-capture-1"}]});
const ledger=()=>({tenantId:tenant,accountId:"account-001",currency:"EUR",direction:"credit",amountMinor:10000,sourceType:"payment",sourceId:"payment-001"});
const input=(overrides={})=>({refundId:"refund-001",amountMinor:2500,currency:"EUR",reasonCode:"billing_error",reason:"Duplicate tuition payment",idempotencyKey:"refund-key-0001",requestedAt:"2026-12-22T10:00:00.000Z",...overrides});
const request=(overrides={})=>createRefundRequest(input(overrides),tenant,actor,payment(),ledger());
const review=(current=request(),overrides={})=>reviewRefundRequest(current,tenant,reviewer,{decision:"approved",reviewedAt:"2026-12-22T10:05:00.000Z",reason:"Validated duplicate payment",...overrides});
const submitted=(current=review())=>markRefundSubmitted(current,tenant,"merchant-a",{providerRefundRef:"provider-refund-001",submittedAt:"2026-12-22T10:08:00.000Z"});
const event=(overrides={})=>({providerRefundRef:"provider-refund-001",providerEventId:"refund-event-001",providerPaymentRef:"provider-payment-001",eventType:"succeeded",amountMinor:2500,currency:"EUR",occurredAt:"2026-12-22T10:10:00.000Z",receivedAt:"2026-12-22T10:11:00.000Z",...overrides});
const proof=(overrides={})=>({outcome:"verified",providerId:"provider-a",providerAccountRef:"merchant-a",providerRefundRef:"provider-refund-001",providerEventId:"refund-event-001",providerPaymentRef:"provider-payment-001",verificationId:"verification-001",method:"webhook-signature",verifiedAt:"2026-12-22T10:10:30.000Z",...overrides});

test("rejects unsupported ISO currency codes in captured payment evidence", () => {
  const captured = payment();
  const originalLedger = ledger();
  assert.throws(() => createRefundRequest(
    input(), tenant, actor,
    { ...captured, currency: "ZZZ" },
    { ...originalLedger, currency: "ZZZ" }
  ), /supported ISO 4217/);
});

test("creates an immutable refund request from captured tenant-bound payment and ledger evidence",()=>{const value=request();assert.equal(value.tenantId,tenant);assert.equal(value.status,"requested");assert.equal(value.amountMinor,2500);assert.ok(Object.isFrozen(value));});
test("rejects untrusted tenant payload, uncaptured payments and mismatched ledger evidence",()=>{assert.throws(()=>createRefundRequest({...input(),tenantId:"tenant-b"},tenant,actor,payment(),ledger()),BadRequestException);assert.throws(()=>createRefundRequest(input(),tenant,actor,{...payment(),status:"pending"},ledger()),BadRequestException);assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),{...ledger(),direction:"debit"}),BadRequestException);assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),{...ledger(),sourceId:"other"}),BadRequestException);});
test("requires valid amount, currency, reason, timestamp and idempotency key",()=>{for(const change of [{amountMinor:0},{amountMinor:1.2},{currency:"USD"},{reasonCode:"other-code"},{reason:" "},{requestedAt:"tomorrow"},{idempotencyKey:"short"}])assert.throws(()=>request(change),BadRequestException);});
test("reserves requested, approved, submitted and settled refunds against over-refunding",()=>{const prior=["requested","approved","submitted","settled"].map((status,i)=>({tenantId:tenant,refundId:"prior-"+i,paymentIntentId:"payment-001",studentAccountId:"account-001",currency:"EUR",amountMinor:2500,idempotencyKey:"prior-key-000"+i,status}));assert.throws(()=>createRefundRequest(input({amountMinor:1}),tenant,actor,payment(),ledger(),prior),BadRequestException);assert.equal(createRefundRequest(input({amountMinor:2500}),tenant,actor,payment(),ledger(),prior.slice(0,3)).amountMinor,2500);});
test("rejects cross-tenant prior refunds and duplicate refund identities",()=>{const prior={tenantId:"tenant-b",refundId:"prior-1",paymentIntentId:"payment-001",studentAccountId:"account-001",currency:"EUR",amountMinor:1000,idempotencyKey:"prior-key-0001",status:"settled"};assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),ledger(),[prior]),BadRequestException);assert.throws(()=>createRefundRequest(input({refundId:"refund-001"}),tenant,actor,payment(),ledger(),[{...prior,tenantId:tenant,refundId:"refund-001"}]),BadRequestException);});
test("enforces independent maker-checker review and terminal decisions",()=>{const current=request();assert.throws(()=>reviewRefundRequest(current,tenant,actor,{decision:"approved",reviewedAt:"2026-12-22T10:05:00.000Z",reason:"Same actor"}),BadRequestException);const approved=review(current);assert.equal(approved.status,"approved");assert.equal(approved.reviewedBy,reviewer);assert.throws(()=>reviewRefundRequest(approved,tenant,"another-reviewer",{decision:"rejected",reviewedAt:"2026-12-22T10:06:00.000Z",reason:"late"}),BadRequestException);});
test("rejects provider outcomes without matching verification evidence",()=>{const approved=review(),queued=submitted(approved);assert.equal(queued.status,"submitted");assert.throws(()=>applyVerifiedRefundEvent(queued,event(),tenant,{...proof(),outcome:"unverified"}),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event(),tenant,{...proof(),providerId:"other"}),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event({amountMinor:2501}),tenant,proof()),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event({providerPaymentRef:"other"}),tenant,proof()),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event({providerRefundRef:"other"}),tenant,proof()),BadRequestException);});
test("records verified settlement and verified failure as immutable terminal outcomes",()=>{const queued=submitted();const settled=applyVerifiedRefundEvent(queued,event(),tenant,proof());assert.equal(settled.status,"settled");assert.equal(settled.providerRefundRef,"provider-refund-001");assert.ok(Object.isFrozen(settled));const failed=applyVerifiedRefundEvent(queued,event({eventType:"failed"}),tenant,proof());assert.equal(failed.status,"failed");});
test("rejects cross-tenant outcomes, invalid transitions and malformed event evidence",()=>{const queued=submitted();assert.throws(()=>applyVerifiedRefundEvent(queued,event(),"tenant-b",proof()),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(request(),event(),tenant,proof()),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event({eventType:"pending"}),tenant,proof()),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event(),tenant,{...proof(),verifiedAt:"tomorrow"}),BadRequestException);});

test("rejects refund reviews that predate the request and submissions that predate approval",()=>{const current=request();assert.throws(()=>reviewRefundRequest(current,tenant,reviewer,{decision:"approved",reviewedAt:"2026-12-22T09:59:59.999Z",reason:"Too early"}),BadRequestException);const approved=review(current);assert.throws(()=>markRefundSubmitted(approved,tenant,"merchant-a",{providerRefundRef:"provider-refund-001",submittedAt:"2026-12-22T10:04:59.999Z"}),BadRequestException);});
test("rejects verified provider refund outcomes that predate submission",()=>{const queued=submitted();assert.throws(()=>applyVerifiedRefundEvent(queued,event({occurredAt:"2026-12-22T10:07:59.999Z",receivedAt:"2026-12-22T10:08:01.000Z"}),tenant,proof({verifiedAt:"2026-12-22T10:08:00.500Z"})),BadRequestException);assert.throws(()=>applyVerifiedRefundEvent(queued,event(),tenant,proof({verifiedAt:"2026-12-22T10:07:59.999Z"})),BadRequestException);});

test("rejects non-enumerable fields and snapshots only own enumerable data",()=>{
  const hidden={...input()};
  Object.defineProperty(hidden,"reason",{value:"Hidden reason",enumerable:false});
  assert.throws(()=>createRefundRequest(hidden,tenant,actor,payment(),ledger()),BadRequestException);
});

test("rejects proxy-backed records whose reflection traps throw",()=>{
  const hostile=new Proxy(input(),{ownKeys(){throw new Error("blocked");}});
  assert.throws(()=>createRefundRequest(hostile,tenant,actor,payment(),ledger()),BadRequestException);
});

test("rejects proxy-backed refund records before any reflection trap executes",()=>{
  let invoked=false;
  const hostileInput=new Proxy(input(),{
    getPrototypeOf(){invoked=true;throw new Error("prototype trap");},
    ownKeys(){invoked=true;throw new Error("keys trap");},
    getOwnPropertyDescriptor(){invoked=true;throw new Error("descriptor trap");}
  });
  assert.throws(()=>createRefundRequest(hostileInput,tenant,actor,payment(),ledger()),BadRequestException);
  const hostilePrior=new Proxy([],{
    get(){invoked=true;throw new Error("array get trap");},
    ownKeys(){invoked=true;throw new Error("array keys trap");}
  });
  assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),ledger(),hostilePrior),BadRequestException);
  const hostileEvents=new Proxy([{eventType:"captured"}],{
    get(){invoked=true;throw new Error("events get trap");}
  });
  assert.throws(()=>createRefundRequest(input(),tenant,actor,{...payment(),events:hostileEvents},ledger()),BadRequestException);
  assert.equal(invoked,false);
});

test("rejects proxy descriptor spoofing at refund request and persisted-record boundaries",()=>{
  let invoked=false;
  const hostileInput=new Proxy(input(),{
    getOwnPropertyDescriptor(target,key){
      invoked=true;
      const descriptor=Reflect.getOwnPropertyDescriptor(target,key);
      if(key==="reason"&&descriptor)return {...descriptor,value:"attacker-controlled reason"};
      return descriptor;
    }
  });
  assert.throws(()=>createRefundRequest(hostileInput,tenant,actor,payment(),ledger()),BadRequestException);
  assert.equal(invoked,false);
});

test("rejects sparse or accessor-backed prior refund and payment-event arrays",()=>{
  const sparse=[];sparse.length=1;
  assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),ledger(),sparse),BadRequestException);
  const events=[{eventType:"captured"}];
  Object.defineProperty(events,"0",{enumerable:true,get(){throw new Error("event getter");}});
  assert.throws(()=>createRefundRequest(input(),tenant,actor,{...payment(),events},ledger()),BadRequestException);
});


test("rejects prior refund reservations with malformed idempotency keys",()=>{
  const prior={tenantId:tenant,refundId:"prior-refund-001",paymentIntentId:"payment-001",studentAccountId:"account-001",currency:"EUR",amountMinor:1000,idempotencyKey:"short",status:"settled"};
  assert.throws(()=>createRefundRequest(input(),tenant,actor,payment(),ledger(),[prior]),/priorRefund.idempotencyKey.*valid refund idempotency key/i);
});

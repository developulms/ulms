import { BadRequestException } from "@nestjs/common";
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const TIMESTAMP = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 40) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
};
export type LedgerDirection = "debit" | "credit";
export interface StudentLedgerEntry {
  readonly entryId: string; readonly tenantId: string; readonly accountId: string; readonly currency: string;
  readonly direction: LedgerDirection; readonly amountMinor: number;
  readonly sourceType: "fee_charge" | "payment" | "scholarship" | "waiver" | "adjustment" | "refund" | "reversal";
  readonly sourceId: string; readonly idempotencyKey: string; readonly effectiveAt: string; readonly recordedAt: string;
  readonly actorId: string; readonly reason: string; readonly reversesEntryId?: string;
}
export interface StudentLedger {
  readonly tenantId: string; readonly accountId: string; readonly currency: string;
  readonly entries: readonly StudentLedgerEntry[]; readonly balanceMinor: number;
}
const LEDGER_FIELDS = [
  "entryId", "tenantId", "accountId", "currency", "direction", "amountMinor", "sourceType",
  "sourceId", "idempotencyKey", "effectiveAt", "recordedAt", "actorId", "reason", "reversesEntryId"
] as const;

function ledgerRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException("Ledger entry must be a plain object.");
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new BadRequestException("Ledger entry must be a plain object.");
    }
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !(LEDGER_FIELDS as readonly string[]).includes(key)) {
        throw new BadRequestException("Ledger entry contains unsupported fields.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) {
        throw new BadRequestException("Ledger entry cannot contain accessor or non-enumerable properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Ledger entry must be a safely readable plain object.");
  }
}
function id(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) throw new BadRequestException(field + " must be a valid identifier.");
  return value;
}
function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new BadRequestException("amountMinor must be a positive safe integer.");
  return value;
}
/** Pure append-only student-ledger policy. Trusted tenant identity, authorization, idempotency storage and MongoDB transactions belong to the service layer. */
export function appendStudentLedgerEntry(current: StudentLedger | null, input: unknown): StudentLedger {
  const source = ledgerRecord(input);
  const allowed = new Set(LEDGER_FIELDS);
  if (Object.keys(source).some(key => !allowed.has(key as typeof LEDGER_FIELDS[number]))) {
    throw new BadRequestException("Ledger entry contains unsupported fields.");
  }
  const tenantId=id(source.tenantId,"tenantId"), accountId=id(source.accountId,"accountId"), entryId=id(source.entryId,"entryId");
  const actorId=id(source.actorId,"actorId"), sourceId=id(source.sourceId,"sourceId"), idempotencyKey=id(source.idempotencyKey,"idempotencyKey");
  if (typeof source.currency !== "string" || !/^[A-Z]{3}$/.test(source.currency)) throw new BadRequestException("currency must be a three-letter uppercase code resolved against PLT-006.");
  if (source.direction !== "debit" && source.direction !== "credit") throw new BadRequestException("direction must be debit or credit.");
  const amountMinor=amount(source.amountMinor);
  const sourceTypes=new Set(["fee_charge","payment","scholarship","waiver","adjustment","refund","reversal"]);
  if (typeof source.sourceType !== "string" || !sourceTypes.has(source.sourceType)) throw new BadRequestException("sourceType is unsupported.");
  if (!TIMESTAMP(source.effectiveAt) || !TIMESTAMP(source.recordedAt) || source.effectiveAt > source.recordedAt) throw new BadRequestException("Ledger timestamps must be canonical and effectiveAt cannot follow recordedAt.");
  if (typeof source.reason !== "string" || source.reason.trim() !== source.reason || source.reason.length < 1 || source.reason.length > 500) throw new BadRequestException("reason must be non-empty trimmed text of at most 500 characters.");
  if (current && (current.tenantId!==tenantId || current.accountId!==accountId || current.currency!==source.currency)) throw new BadRequestException("Ledger tenant, account and currency scope is immutable.");
  const entries=current?[...current.entries]:[];
  if (entries.some(e=>e.entryId===entryId || e.idempotencyKey===idempotencyKey)) throw new BadRequestException("Duplicate ledger entry or idempotency key.");
  const balanceMinor=(current?.balanceMinor??0)+(source.direction==="debit"?amountMinor:-amountMinor);
  if (!Number.isSafeInteger(balanceMinor)) throw new BadRequestException("Ledger balance exceeds the safe integer range.");
  const reversesEntryId=source.reversesEntryId===undefined?undefined:id(source.reversesEntryId,"reversesEntryId");
  if (reversesEntryId) {
    const original=entries.find(e=>e.entryId===reversesEntryId);
    if (!original) throw new BadRequestException("A reversal must reference an existing entry in this account.");
    if (entries.some(e=>e.reversesEntryId===reversesEntryId)) throw new BadRequestException("A ledger entry can only be reversed once.");
    if (source.direction!==(original.direction==="debit"?"credit":"debit") || amountMinor!==original.amountMinor) throw new BadRequestException("A reversal must exactly offset the original entry.");
  } else if (source.sourceType==="reversal") throw new BadRequestException("A reversal entry must reference the original entry.");
  const entry:StudentLedgerEntry=Object.freeze({entryId,tenantId,accountId,currency:source.currency,direction:source.direction,amountMinor,sourceType:source.sourceType as StudentLedgerEntry["sourceType"],sourceId,idempotencyKey,effectiveAt:source.effectiveAt,recordedAt:source.recordedAt,actorId,reason:source.reason,...(reversesEntryId?{reversesEntryId}:{})});
  return Object.freeze({tenantId,accountId,currency:source.currency,entries:Object.freeze([...entries,entry]),balanceMinor});
}

test("rejects inherited, symbol and non-enumerable ledger fields",()=>{
  const inherited=Object.assign(Object.create({tenantId:"tenant-a"}),entry());
  delete inherited.tenantId;
  assert.throws(()=>appendStudentLedgerEntry(null,inherited),BadRequestException);
  const symbol=entry(); symbol[Symbol("hidden")]="unexpected";
  assert.throws(()=>appendStudentLedgerEntry(null,symbol),BadRequestException);
  const hidden=entry(); Object.defineProperty(hidden,"actorId",{value:"billing-worker",enumerable:false});
  assert.throws(()=>appendStudentLedgerEntry(null,hidden),BadRequestException);
});
test("rejects accessor-backed ledger fields without invoking getters",()=>{
  let invoked=false; const accessor=entry();
  Object.defineProperty(accessor,"amountMinor",{enumerable:true,get(){invoked=true;return 125000;}});
  assert.throws(()=>appendStudentLedgerEntry(null,accessor),BadRequestException);
  assert.equal(invoked,false);
});
test("fails closed on hostile ledger proxies and snapshots values without property reads",()=>{
  const hostile=new Proxy(entry(),{ownKeys(){throw new Error("reflection blocked");}});
  assert.throws(()=>appendStudentLedgerEntry(null,hostile),BadRequestException);
  const proxy=new Proxy(entry(),{get(target,key,receiver){if(key==="amountMinor")throw new Error("getter must not run");return Reflect.get(target,key,receiver);}});
  const result=appendStudentLedgerEntry(null,proxy);
  assert.equal(result.entries[0].amountMinor,125000);
});

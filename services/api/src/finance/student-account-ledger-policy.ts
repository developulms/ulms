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
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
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
  if (!isRecord(input)) throw new BadRequestException("Ledger entry must be an object.");
  const allowed = new Set(["entryId","tenantId","accountId","currency","direction","amountMinor","sourceType","sourceId","idempotencyKey","effectiveAt","recordedAt","actorId","reason","reversesEntryId"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new BadRequestException("Ledger entry contains unsupported fields.");
  const tenantId=id(input.tenantId,"tenantId"), accountId=id(input.accountId,"accountId"), entryId=id(input.entryId,"entryId");
  const actorId=id(input.actorId,"actorId"), sourceId=id(input.sourceId,"sourceId"), idempotencyKey=id(input.idempotencyKey,"idempotencyKey");
  if (typeof input.currency !== "string" || !/^[A-Z]{3}$/.test(input.currency)) throw new BadRequestException("currency must be a three-letter uppercase code resolved against PLT-006.");
  if (input.direction !== "debit" && input.direction !== "credit") throw new BadRequestException("direction must be debit or credit.");
  const amountMinor=amount(input.amountMinor);
  const sourceTypes=new Set(["fee_charge","payment","scholarship","waiver","adjustment","refund","reversal"]);
  if (typeof input.sourceType !== "string" || !sourceTypes.has(input.sourceType)) throw new BadRequestException("sourceType is unsupported.");
  if (!TIMESTAMP(input.effectiveAt) || !TIMESTAMP(input.recordedAt) || input.effectiveAt > input.recordedAt) throw new BadRequestException("Ledger timestamps must be canonical and effectiveAt cannot follow recordedAt.");
  if (typeof input.reason !== "string" || input.reason.trim() !== input.reason || input.reason.length < 1 || input.reason.length > 500) throw new BadRequestException("reason must be non-empty trimmed text of at most 500 characters.");
  if (current && (current.tenantId!==tenantId || current.accountId!==accountId || current.currency!==input.currency)) throw new BadRequestException("Ledger tenant, account and currency scope is immutable.");
  const entries=current?[...current.entries]:[];
  if (entries.some(e=>e.entryId===entryId || e.idempotencyKey===idempotencyKey)) throw new BadRequestException("Duplicate ledger entry or idempotency key.");
  const balanceMinor=(current?.balanceMinor??0)+(input.direction==="debit"?amountMinor:-amountMinor);
  if (!Number.isSafeInteger(balanceMinor)) throw new BadRequestException("Ledger balance exceeds the safe integer range.");
  const reversesEntryId=input.reversesEntryId===undefined?undefined:id(input.reversesEntryId,"reversesEntryId");
  if (reversesEntryId) {
    const original=entries.find(e=>e.entryId===reversesEntryId);
    if (!original) throw new BadRequestException("A reversal must reference an existing entry in this account.");
    if (entries.some(e=>e.reversesEntryId===reversesEntryId)) throw new BadRequestException("A ledger entry can only be reversed once.");
    if (input.direction!==(original.direction==="debit"?"credit":"debit") || amountMinor!==original.amountMinor) throw new BadRequestException("A reversal must exactly offset the original entry.");
  } else if (input.sourceType==="reversal") throw new BadRequestException("A reversal entry must reference the original entry.");
  const entry:StudentLedgerEntry=Object.freeze({entryId,tenantId,accountId,currency:input.currency,direction:input.direction,amountMinor,sourceType:input.sourceType as StudentLedgerEntry["sourceType"],sourceId,idempotencyKey,effectiveAt:input.effectiveAt,recordedAt:input.recordedAt,actorId,reason:input.reason,...(reversesEntryId?{reversesEntryId}:{})});
  return Object.freeze({tenantId,accountId,currency:input.currency,entries:Object.freeze([...entries,entry]),balanceMinor});
}

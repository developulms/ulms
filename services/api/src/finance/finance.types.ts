import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type FeeScheduleStatus = "draft" | "published" | "retired";
export type FeeFrequency = "one-time" | "per-term" | "annual";
export interface FeeScheduleScope {
  programId?: string;
  academicTermId?: string;
}
export interface FeeScheduleLine {
  code: string;
  label: string;
  amountMinor: number;
  frequency: FeeFrequency;
  mandatory: boolean;
}
export interface FeeScheduleDocument extends TenantOwnedDocument {
  _id: string;
  name: string;
  description: string;
  currency: string;
  scope: FeeScheduleScope;
  scopeKey: string;
  effectiveFrom: Date;
  effectiveTo: Date;
  currentVersion: number;
  status: FeeScheduleStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  retiredAt: Date | null;
  retiredBy: string | null;
}
export interface FeeScheduleVersionDocument extends TenantOwnedDocument {
  _id: string;
  scheduleId: string;
  version: number;
  name: string;
  description: string;
  currency: string;
  scope: FeeScheduleScope;
  scopeKey: string;
  effectiveFrom: Date;
  effectiveTo: Date;
  lines: FeeScheduleLine[];
  changeNote: string;
  createdBy: string;
  createdAt: Date;
}
export interface FeeScheduleInput {
  name: string;
  description: string;
  currency: string;
  scope?: FeeScheduleScope;
  effectiveFrom: string;
  effectiveTo: string;
  lines: readonly FeeScheduleLine[];
}
export interface UpdateFeeScheduleInput extends FeeScheduleInput {
  expectedVersion: number;
  changeNote: string;
}
export interface FeeScheduleLifecycleInput {
  expectedVersion: number;
}
export interface RetireFeeScheduleInput extends FeeScheduleLifecycleInput {
  reason: string;
}

export type FeeScheduleAuditAction = "created" | "version-created" | "published" | "retired";
export interface FeeScheduleAuditDocument extends TenantOwnedDocument {
  _id: string;
  scheduleId: string;
  action: FeeScheduleAuditAction;
  version: number;
  actor: string;
  occurredAt: Date;
  fromStatus: FeeScheduleStatus | null;
  toStatus: FeeScheduleStatus;
  reason?: string;
}

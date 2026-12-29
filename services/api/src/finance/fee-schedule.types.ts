import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { FeeSchedule } from "./fee-schedule-policy";
export interface FeeScheduleDocument extends TenantOwnedDocument, FeeSchedule { _id: string; createdAt: Date; updatedAt: Date; }
export interface CreateFeeScheduleInput { programId: string; termId: string; currency: string; effectiveFrom: string; effectiveTo?: string | null; lines: FeeSchedule["lines"]; }
export interface FeeScheduleLifecycleInput { expectedVersion: number; expectedUpdatedAt: string; }

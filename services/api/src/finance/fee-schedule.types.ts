import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { FeeSchedule } from "./fee-schedule-policy";
export type FeeScheduleDocument = Omit<FeeSchedule, "tenantId"> & TenantOwnedDocument & { _id: string; createdAt: Date; updatedAt: Date; };
export interface CreateFeeScheduleInput { programId: string; termId: string; currency: string; effectiveFrom: string; effectiveTo?: string | null; lines: FeeSchedule["lines"]; }
export interface FeeScheduleLifecycleInput { expectedVersion: number; expectedUpdatedAt: string; }

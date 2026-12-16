import { Document } from "mongodb";

export interface TenantActivityEvent extends Document {
  _id: string;
  tenantId: string;
  subjectId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  occurredAt: Date;
}

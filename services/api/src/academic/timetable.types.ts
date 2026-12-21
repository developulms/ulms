import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type TimetableStatus = "draft" | "published";

export interface TimetableSlotInput {
  readonly id: string;
  readonly dayOfWeek: number;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly roomId?: string;
  readonly staffIds: readonly string[];
  readonly cohortIds: readonly string[];
}

export interface TimetableDocument extends TenantOwnedDocument {
  _id: string;
  calendarId: string;
  termCode: string;
  timezone: string;
  status: TimetableStatus;
  slots: TimetableSlotInput[];
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

export interface CreateTimetableInput {
  calendarId: string;
  termCode: string;
  slots: readonly TimetableSlotInput[];
}

export interface UpdateTimetableInput {
  expectedUpdatedAt: string;
  slots: readonly TimetableSlotInput[];
}

export interface PublishTimetableInput {
  expectedUpdatedAt: string;
}

import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LibraryHoldStatus = "queued" | "ready" | "fulfilled" | "cancelled" | "expired";
export interface LibraryHold extends TenantOwnedDocument {
  _id: string;
  catalogRecordId: string;
  accessionNumber: string;
  title: string;
  borrowerSubjectId: string;
  status: LibraryHoldStatus;
  active: boolean;
  queueEnteredAt: Date;
  queueSequence: number;
  pickupExpiresAt: Date | null;
  fulfilledAt: Date | null;
  cancelledAt: Date | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

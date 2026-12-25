import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LibraryLoanStatus = "active" | "returned";
export interface LibraryLoan extends TenantOwnedDocument {
  _id: string;
  catalogRecordId: string;
  accessionNumber: string;
  title: string;
  borrowerSubjectId: string;
  status: LibraryLoanStatus;
  issuedAt: Date;
  dueAt: Date;
  returnedAt: Date | null;
  renewalCount: number;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}
export interface LibraryLoanMutationInput {
  expectedUpdatedAt: string;
}

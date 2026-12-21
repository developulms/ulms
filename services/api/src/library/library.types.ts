import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type LibraryMaterialType = "book" | "journal" | "thesis" | "media" | "digital";
export type LibraryRecordStatus = "active" | "withdrawn";

export interface LibraryCatalogRecord extends TenantOwnedDocument {
  _id: string;
  accessionNumber: string;
  title: string;
  creators: string[];
  materialType: LibraryMaterialType;
  isbn?: string;
  subjects: string[];
  publicationYear?: number;
  status: LibraryRecordStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLibraryCatalogRecordInput {
  accessionNumber: string;
  title: string;
  creators: string[];
  materialType: LibraryMaterialType;
  isbn?: string;
  subjects?: string[];
  publicationYear?: number;
}

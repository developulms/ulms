import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type SearchWorkspace = "courses" | "library" | "communications" | "learningContent";
export interface CrossDomainSearchResult {
  id: string;
  domain: string;
  title: string;
  subtitle: string;
  workspace: SearchWorkspace;
  updatedAt: string;
}
export interface CrossDomainSearchResponse {
  query: string;
  generatedAt: string;
  sourcesSearched: string[];
  results: CrossDomainSearchResult[];
  limit: number;
}
export type SearchDocument = TenantOwnedDocument & {
  _id: string;
  title: string;
  status: string;
  updatedAt: Date;
  code?: string;
  description?: string;
  accessionNumber?: string;
  creators?: string[];
  subjects?: string[];
  body?: string;
  courseOfferingId?: string;
};

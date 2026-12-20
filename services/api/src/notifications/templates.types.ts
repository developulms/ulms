import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export interface TenantCommunicationTemplate extends TenantOwnedDocument {
  _id: string;
  code: string;
  name: string;
  locale: string;
  status: "active" | "retired";
  currentPublishedVersion: number | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantCommunicationTemplateVersion extends TenantOwnedDocument {
  _id: string;
  templateId: string;
  version: number;
  subject: string;
  body: string;
  variables: string[];
  status: "draft" | "published";
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface CreateCommunicationTemplateInput {
  code: string;
  name: string;
  locale: string;
  subject: string;
  body: string;
  variables: string[];
}

export interface CreateCommunicationTemplateVersionInput {
  subject: string;
  body: string;
  variables: string[];
  expectedUpdatedAt: string;
}

export interface PublishCommunicationTemplateVersionInput {
  expectedUpdatedAt: string;
}

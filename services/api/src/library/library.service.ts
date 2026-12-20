import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { CreateLibraryCatalogRecordInput, LibraryCatalogRecord, LibraryMaterialType } from "./library.types";

const MATERIAL_TYPES: readonly LibraryMaterialType[] = ["book", "journal", "thesis", "media", "digital"];

@Injectable()
export class LibraryService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get catalog(): TenantMongoCollection<LibraryCatalogRecord> {
    return this.collections.forCollection<LibraryCatalogRecord>("library_catalog");
  }

  private validate(input: CreateLibraryCatalogRecordInput): void {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new BadRequestException("A catalog record is required.");
    if (typeof input.accessionNumber !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._/-]{1,63}$/.test(input.accessionNumber.trim())) {
      throw new BadRequestException("Accession number must contain 2–64 valid characters.");
    }
    if (typeof input.title !== "string" || input.title.trim().length < 1 || input.title.trim().length > 240) {
      throw new BadRequestException("Title must contain 1–240 characters.");
    }
    if (!Array.isArray(input.creators) || input.creators.length < 1 || input.creators.length > 20 ||
      input.creators.some(value => typeof value !== "string" || !value.trim() || value.trim().length > 160)) {
      throw new BadRequestException("Creators must be an array of at most 20 non-empty names.");
    }
    if (!MATERIAL_TYPES.includes(input.materialType)) throw new BadRequestException("Unsupported library material type.");
    if (input.isbn !== undefined && (typeof input.isbn !== "string" || !/^[0-9Xx-]{10,17}$/.test(input.isbn))) {
      throw new BadRequestException("ISBN format is invalid.");
    }
    if (input.subjects !== undefined && (!Array.isArray(input.subjects) || input.subjects.length > 30 ||
      input.subjects.some(value => typeof value !== "string" || !value.trim() || value.trim().length > 80))) {
      throw new BadRequestException("Subjects must contain at most 30 non-empty labels.");
    }
    if (input.publicationYear !== undefined && (!Number.isInteger(input.publicationYear) ||
      input.publicationYear < 1400 || input.publicationYear > new Date().getUTCFullYear() + 1)) {
      throw new BadRequestException("Publication year is outside the supported range.");
    }
  }

  async create(input: CreateLibraryCatalogRecordInput): Promise<LibraryCatalogRecord> {
    this.validate(input);
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "library-catalog", tenantId: context.tenantId },
      "library.catalog.create",
      { requiredPermissions: ["library.catalog.create"] }
    );
    return this.mongo.withTransaction(async session => {
      const now = new Date();
      const record: LibraryCatalogRecord = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        accessionNumber: input.accessionNumber.trim(),
        title: input.title.trim(),
        creators: input.creators.map(value => value.trim()),
        materialType: input.materialType,
        ...(input.isbn ? { isbn: input.isbn.trim() } : {}),
        subjects: (input.subjects ?? []).map(value => value.trim()),
        ...(input.publicationYear !== undefined ? { publicationYear: input.publicationYear } : {}),
        status: "active",
        createdBy: context.subjectId,
        updatedBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };
      try {
        await this.catalog.insertOne(record, session);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) throw new ConflictException("Accession number already exists in this tenant.");
        throw error;
      }
      await this.outbox.append({
        eventType: "library.catalog.record.created",
        schemaVersion: 1,
        aggregateType: "library-catalog-record",
        aggregateId: record._id,
        payload: { recordId: record._id, accessionNumber: record.accessionNumber, materialType: record.materialType }
      }, session);
      return record;
    });
  }

  async list(input: { query?: string; materialType?: string; limit?: string } = {}) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "library-catalog-list", tenantId: context.tenantId },
      "library.catalog.read",
      { requiredPermissions: ["library.catalog.read"] }
    );
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    const filter: Filter<LibraryCatalogRecord> = { status: "active" };
    if (input.materialType !== undefined) {
      if (!MATERIAL_TYPES.includes(input.materialType as LibraryMaterialType)) throw new BadRequestException("Unsupported material type filter.");
      filter.materialType = input.materialType as LibraryMaterialType;
    }
    if (input.query !== undefined) {
      if (typeof input.query !== "string" || input.query.trim().length < 1 || input.query.length > 120) {
        throw new BadRequestException("Search query must contain 1–120 characters.");
      }
      const escaped = input.query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { accessionNumber: { $regex: escaped, $options: "i" } },
        { creators: { $regex: escaped, $options: "i" } },
        { subjects: { $regex: escaped, $options: "i" } }
      ];
    }
    const items = await this.catalog.find(filter).sort({ title: 1, _id: 1 }).limit(limit).toArray();
    return { items, limit };
  }
}

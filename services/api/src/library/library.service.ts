import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { CreateLibraryCatalogRecordInput, LibraryCatalogRecord, LibraryMaterialType } from "./library.types";

const MATERIAL_TYPES: readonly LibraryMaterialType[] = ["book", "journal", "thesis", "media", "digital"];

function isValidIsbn(value: string): boolean {
  const isbn = value.replace(/-/g, "").toUpperCase();
  if (/^[0-9]{9}[0-9X]$/.test(isbn)) {
    const checksum = Array.from(isbn).reduce((sum, character, index) =>
      sum + (character === "X" ? 10 : Number(character)) * (10 - index), 0);
    return checksum % 11 === 0;
  }
  if (/^97[89][0-9]{10}$/.test(isbn)) {
    const digits = Array.from(isbn, Number);
    const checksum = digits.slice(0, 12).reduce((sum, digit, index) =>
      sum + digit * (index % 2 === 0 ? 1 : 3), 0);
    return (10 - (checksum % 10)) % 10 === digits[12];
  }
  return false;
}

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

  private validate(input: CreateLibraryCatalogRecordInput): CreateLibraryCatalogRecordInput {
    const fail = (message: string): never => { throw new BadRequestException(message); };
    if (!input || typeof input !== "object" || Array.isArray(input) || utilTypes.isProxy(input)) throw new BadRequestException("A plain catalog record is required.");
    const allowed = new Set(["accessionNumber", "title", "creators", "materialType", "isbn", "subjects", "publicationYear"]);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    try {
      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null) fail("Catalog record must be a plain object.");
      for (const key of Reflect.ownKeys(input)) {
        if (typeof key !== "string" || !allowed.has(key)) throw new BadRequestException("Catalog record contains unsupported fields.");
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) throw new BadRequestException("Catalog record must contain own enumerable data properties.");
        snapshot[key] = descriptor.value;
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      fail("Catalog record cannot be safely inspected.");
    }
    for (const key of ["accessionNumber", "title", "creators", "materialType"]) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) fail("Catalog record is missing a required field.");
    const safeArray = (value: unknown, maximum: number, field: string, maxTextLength = 160): string[] => {
      if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) throw new BadRequestException(field + " must be a plain array.");
      const length = Object.getOwnPropertyDescriptor(value, "length")?.value;
      if (!Number.isSafeInteger(length) || length < 0 || length > maximum) fail(field + " exceeds its item limit.");
      const keys = Reflect.ownKeys(value);
      if (keys.length !== length + 1 || keys.some(key => key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length))) fail(field + " must be a dense array without custom properties.");
      const result: string[] = [];
      const seen = new Set<string>();
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value") || typeof descriptor.value !== "string" || !descriptor.value.trim() || descriptor.value.trim().length > maxTextLength) throw new BadRequestException(field + " must contain bounded non-empty text values.");
        const item = descriptor.value.trim();
        const normalized = item.toLocaleLowerCase("en");
        if (seen.has(normalized)) fail(field + " cannot contain duplicate values.");
        seen.add(normalized);
        result.push(item);
      }
      return result;
    };
    if (typeof snapshot.accessionNumber !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._/-]{1,63}$/.test(snapshot.accessionNumber.trim())) fail("Accession number must contain 2–64 valid characters.");
    if (typeof snapshot.title !== "string" || snapshot.title.trim().length < 1 || snapshot.title.trim().length > 240) fail("Title must contain 1–240 characters.");
    const creators = safeArray(snapshot.creators, 20, "Creators");
    if (!MATERIAL_TYPES.includes(snapshot.materialType as LibraryMaterialType)) fail("Unsupported library material type.");
    let normalizedIsbn: string | undefined;
    if (snapshot.isbn !== undefined) {
      if (typeof snapshot.isbn !== "string" || snapshot.isbn.trim().length === 0 || !isValidIsbn(snapshot.isbn.trim())) {
        fail("ISBN must have a valid ISBN-10 or ISBN-13 checksum.");
      }
      normalizedIsbn = (snapshot.isbn as string).replace(/-/g, "").toUpperCase();
    }
    const subjects = snapshot.subjects === undefined ? [] : safeArray(snapshot.subjects, 30, "Subjects", 80);
    if (snapshot.publicationYear !== undefined && (!Number.isInteger(snapshot.publicationYear) || (snapshot.publicationYear as number) < 1400 || (snapshot.publicationYear as number) > new Date().getUTCFullYear() + 1)) fail("Publication year is outside the supported range.");
    return Object.freeze({
      accessionNumber: (snapshot.accessionNumber as string).trim(), title: (snapshot.title as string).trim(),
      creators: Object.freeze(creators) as unknown as string[], materialType: snapshot.materialType as LibraryMaterialType,
      ...(normalizedIsbn ? { isbn: normalizedIsbn } : {}),
      subjects: Object.freeze(subjects) as unknown as string[],
      ...(snapshot.publicationYear !== undefined ? { publicationYear: snapshot.publicationYear as number } : {})
    });
  }

  async create(input: CreateLibraryCatalogRecordInput): Promise<LibraryCatalogRecord> {
    input = this.validate(input);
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

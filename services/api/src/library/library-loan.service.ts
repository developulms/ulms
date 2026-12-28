import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LibraryCatalogRecord } from "./library.types";
import { LibraryLoan, LibraryLoanMutationInput } from "./library-loan.types";
import { LibraryHoldService } from "./library-hold.service";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const LOAN_DAYS = 21;
const RENEWAL_DAYS = 14;
const MAX_RENEWALS = 2;

function expectedUpdatedAt(input: unknown): Date {
  if (!input || typeof input !== "object" || Array.isArray(input) || utilTypes.isProxy(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A loan concurrency token is required.");
  }
  const keys = Reflect.ownKeys(input);
  if (keys.length !== 1 || keys[0] !== "expectedUpdatedAt") {
    throw new BadRequestException("Only expectedUpdatedAt is accepted.");
  }
  const descriptor = Object.getOwnPropertyDescriptor(input, "expectedUpdatedAt");
  if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
      typeof descriptor.value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(descriptor.value)) {
    throw new BadRequestException("A canonical expectedUpdatedAt timestamp is required.");
  }
  const date = new Date(descriptor.value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== descriptor.value) {
    throw new BadRequestException("The loan concurrency timestamp is invalid.");
  }
  return date;
}

@Injectable()
export class LibraryLoanService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly auth: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly holds: LibraryHoldService
  ) {}

  private get loans(): TenantMongoCollection<LibraryLoan> {
    return this.collections.forCollection<LibraryLoan>("library_loans");
  }
  private get catalog(): TenantMongoCollection<LibraryCatalogRecord> {
    return this.collections.forCollection<LibraryCatalogRecord>("library_catalog");
  }

  async listMine(rawLimit?: string) {
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-loan-list", tenantId: context.tenantId },
      "library.loan.read", { requiredPermissions: ["library.loan.read"] });
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    const filter: Filter<LibraryLoan> = { borrowerSubjectId: context.subjectId };
    const items = await this.loans.find(filter).sort({ issuedAt: -1, _id: 1 }).limit(limit).toArray();
    return { items, limit };
  }

  async checkout(catalogRecordId: string): Promise<LibraryLoan> {
    if (typeof catalogRecordId !== "string" || !ID.test(catalogRecordId)) {
      throw new BadRequestException("A valid physical catalog record identifier is required.");
    }
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-loan", tenantId: context.tenantId },
      "library.loan.checkout", { requiredPermissions: ["library.loan.checkout"] });
    return this.mongo.withTransaction(async session => {
      const record = await this.catalog.findOne({ _id: catalogRecordId, status: "active" }, session);
      if (!record || record.materialType === "digital") {
        throw new NotFoundException("An active physical catalog record in this tenant is required.");
      }
      await this.holds.fulfillReadyForBorrower(catalogRecordId, context.subjectId, session);
      const now = new Date();
      const loan: LibraryLoan = {
        _id: randomUUID(), tenantId: context.tenantId, catalogRecordId: record._id,
        accessionNumber: record.accessionNumber, title: record.title,
        borrowerSubjectId: context.subjectId, status: "active",
        issuedAt: now, dueAt: new Date(now.getTime() + LOAN_DAYS * 86_400_000),
        returnedAt: null, renewalCount: 0,
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      try {
        await this.loans.insertOne(loan, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("This library item is already on loan.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "library.loan.checked-out", schemaVersion: 1,
        aggregateType: "library-loan", aggregateId: loan._id,
        payload: { loanId: loan._id, catalogRecordId: record._id, borrowerSubjectId: context.subjectId, dueAt: loan.dueAt.toISOString() }
      }, session);
      return loan;
    });
  }

  async renew(loanId: string, input: LibraryLoanMutationInput) {
    if (typeof loanId !== "string" || !ID.test(loanId)) throw new BadRequestException("A valid loan identifier is required.");
    const expected = expectedUpdatedAt(input);
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-loan", tenantId: context.tenantId },
      "library.loan.renew", { requiredPermissions: ["library.loan.renew"] });
    return this.mongo.withTransaction(async session => {
      const loan = await this.loans.findOne({ _id: loanId, borrowerSubjectId: context.subjectId, status: "active" }, session);
      if (!loan) throw new NotFoundException("An active loan belonging to the current subject was not found.");
      if (loan.updatedAt.getTime() !== expected.getTime()) throw new ConflictException("The loan changed; refresh before renewing.");
      if (loan.dueAt <= new Date()) throw new ConflictException("Overdue loans cannot be renewed.");
      if (loan.renewalCount >= MAX_RENEWALS) throw new ConflictException("The maximum number of renewals has been reached.");
      const now = new Date();
      const dueAt = new Date(loan.dueAt.getTime() + RENEWAL_DAYS * 86_400_000);
      const nextRenewalCount = loan.renewalCount + 1;
      const result = await this.loans.updateOne(
        { _id: loan._id, status: "active", updatedAt: expected },
        { $set: { dueAt, updatedAt: now, updatedBy: context.subjectId }, $inc: { renewalCount: 1 } },
        session
      );
      if (result.matchedCount !== 1) throw new ConflictException("The loan changed while renewal was being processed.");
      await this.outbox.append({
        eventType: "library.loan.renewed", schemaVersion: 1,
        aggregateType: "library-loan", aggregateId: loan._id,
        payload: { loanId: loan._id, previousDueAt: loan.dueAt.toISOString(), dueAt: dueAt.toISOString(), renewalCount: nextRenewalCount }
      }, session);
      return { ...loan, dueAt, renewalCount: nextRenewalCount, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async returnLoan(loanId: string, input: LibraryLoanMutationInput) {
    if (typeof loanId !== "string" || !ID.test(loanId)) throw new BadRequestException("A valid loan identifier is required.");
    const expected = expectedUpdatedAt(input);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const loan = await this.loans.findOne({ _id: loanId, status: "active" }, session);
      if (!loan) throw new NotFoundException("An active loan in this tenant was not found.");
      const isBorrower = loan.borrowerSubjectId === context.subjectId;
      this.auth.assertCurrentAllowed({ type: "library-loan", tenantId: context.tenantId },
        isBorrower ? "library.loan.return" : "library.loan.return.manage",
        { requiredPermissions: [isBorrower ? "library.loan.return" : "library.loan.return.manage"] });
      if (loan.updatedAt.getTime() !== expected.getTime()) throw new ConflictException("The loan changed; refresh before returning it.");
      const now = new Date();
      const result = await this.loans.updateOne(
        { _id: loan._id, status: "active", updatedAt: expected },
        { $set: { status: "returned", returnedAt: now, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.matchedCount !== 1) throw new ConflictException("The loan changed while return was being processed.");
      await this.holds.promoteNextForItem(loan.catalogRecordId, session);
      await this.outbox.append({
        eventType: "library.loan.returned", schemaVersion: 1,
        aggregateType: "library-loan", aggregateId: loan._id,
        payload: { loanId: loan._id, catalogRecordId: loan.catalogRecordId, borrowerSubjectId: loan.borrowerSubjectId }
      }, session);
      return { ...loan, status: "returned" as const, returnedAt: now, updatedAt: now, updatedBy: context.subjectId };
    });
  }
}

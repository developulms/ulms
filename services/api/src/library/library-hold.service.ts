import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LibraryCatalogRecord } from "./library.types";
import { LibraryLoan } from "./library-loan.types";
import { LibraryHold } from "./library-hold.types";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;

@Injectable()
export class LibraryHoldService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly auth: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get holds(): TenantMongoCollection<LibraryHold> {
    return this.collections.forCollection<LibraryHold>("library_holds");
  }
  private get loans(): TenantMongoCollection<LibraryLoan> {
    return this.collections.forCollection<LibraryLoan>("library_loans");
  }
  private get catalog(): TenantMongoCollection<LibraryCatalogRecord> {
    return this.collections.forCollection<LibraryCatalogRecord>("library_catalog");
  }

  async listMine(rawLimit?: string) {
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-hold-list", tenantId: context.tenantId },
      "library.hold.read", { requiredPermissions: ["library.hold.read"] });
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    return this.mongo.withTransaction(async session => {
      const current = await this.holds.find({ borrowerSubjectId: context.subjectId }, session).toArray();
      for (const catalogRecordId of new Set(current.map(hold => hold.catalogRecordId))) {
        await this.promoteNextForItem(catalogRecordId, session);
      }
      const items = await this.holds.find({ borrowerSubjectId: context.subjectId }, session)
        .sort({ createdAt: -1, _id: 1 }).limit(limit).toArray();
      return { items, limit };
    });
  }

  async place(catalogRecordId: string): Promise<LibraryHold> {
    if (typeof catalogRecordId !== "string" || !ID.test(catalogRecordId)) {
      throw new BadRequestException("A valid physical catalog record identifier is required.");
    }
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-hold", tenantId: context.tenantId },
      "library.hold.create", { requiredPermissions: ["library.hold.create"] });
    return this.mongo.withTransaction(async session => {
      const record = await this.catalog.findOne({ _id: catalogRecordId, status: "active" }, session);
      if (!record || record.materialType === "digital") {
        throw new NotFoundException("An active physical catalog record in this tenant is required.");
      }
      await this.promoteNextForItem(catalogRecordId, session);
      const existing = await this.holds.findOne({
        catalogRecordId, borrowerSubjectId: context.subjectId, status: { $in: ["queued", "ready"] }
      }, session);
      if (existing) throw new ConflictException("A hold for this library item is already active for this account.");
      const activeLoan = await this.loans.findOne({ catalogRecordId, status: "active" }, session);
      const readyHold = await this.holds.findOne({ catalogRecordId, status: "ready" }, session);
      const prior = await this.holds.find({ catalogRecordId }, session).sort({ queueSequence: -1, _id: 1 }).limit(1).toArray();
      const queueSequence = (prior[0]?.queueSequence ?? 0) + 1;
      const now = new Date();
      const status: LibraryHold["status"] = !activeLoan && !readyHold ? "ready" : "queued";
      const hold: LibraryHold = {
        _id: randomUUID(), tenantId: context.tenantId, catalogRecordId,
        accessionNumber: record.accessionNumber, title: record.title,
        borrowerSubjectId: context.subjectId, status, active: true, queueEnteredAt: now, queueSequence,
        pickupExpiresAt: status === "ready" ? new Date(now.getTime() + PICKUP_WINDOW_MS) : null,
        fulfilledAt: null, cancelledAt: null,
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      try {
        await this.holds.insertOne(hold, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("An active hold already exists for this account or item.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "library.hold.placed", schemaVersion: 1,
        aggregateType: "library-hold", aggregateId: hold._id,
        payload: { holdId: hold._id, catalogRecordId, borrowerSubjectId: context.subjectId, status }
      }, session);
      if (status === "ready") {
        await this.outbox.append({
          eventType: "library.hold.ready", schemaVersion: 1,
          aggregateType: "library-hold", aggregateId: hold._id,
          payload: { holdId: hold._id, catalogRecordId, pickupExpiresAt: hold.pickupExpiresAt!.toISOString() }
        }, session);
      }
      return hold;
    });
  }

  async cancel(holdId: string) {
    if (typeof holdId !== "string" || !ID.test(holdId)) throw new BadRequestException("A valid hold identifier is required.");
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "library-hold", tenantId: context.tenantId },
      "library.hold.cancel", { requiredPermissions: ["library.hold.cancel"] });
    return this.mongo.withTransaction(async session => {
      const hold = await this.holds.findOne({ _id: holdId, borrowerSubjectId: context.subjectId }, session);
      if (!hold) throw new NotFoundException("A hold belonging to the current subject was not found.");
      if (hold.status !== "queued" && hold.status !== "ready") {
        throw new ConflictException("Only queued or ready holds can be cancelled.");
      }
      const now = new Date();
      const result = await this.holds.updateOne(
        { _id: hold._id, borrowerSubjectId: context.subjectId, status: hold.status },
        { $set: { status: "cancelled", active: false, cancelledAt: now, pickupExpiresAt: null, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.matchedCount !== 1) throw new ConflictException("The hold changed while cancellation was being processed.");
      await this.outbox.append({
        eventType: "library.hold.cancelled", schemaVersion: 1,
        aggregateType: "library-hold", aggregateId: hold._id,
        payload: { holdId: hold._id, catalogRecordId: hold.catalogRecordId, borrowerSubjectId: context.subjectId }
      }, session);
      await this.promoteNextForItem(hold.catalogRecordId, session);
      return { ...hold, status: "cancelled" as const, active: false, cancelledAt: now, pickupExpiresAt: null, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async fulfillReadyForBorrower(catalogRecordId: string, borrowerSubjectId: string, session: ClientSession) {
    await this.promoteNextForItem(catalogRecordId, session);
    const ready = await this.holds.findOne({ catalogRecordId, status: "ready" }, session);
    if (!ready) return null;
    if (ready.borrowerSubjectId !== borrowerSubjectId) {
      throw new ConflictException("This library item is reserved for another borrower.");
    }
    const now = new Date();
    const result = await this.holds.updateOne(
      { _id: ready._id, status: "ready", borrowerSubjectId },
      { $set: { status: "fulfilled", active: false, fulfilledAt: now, pickupExpiresAt: null, updatedAt: now, updatedBy: borrowerSubjectId } },
      session
    );
    if (result.matchedCount !== 1) throw new ConflictException("The reservation changed while checkout was being processed.");
    await this.outbox.append({
      eventType: "library.hold.fulfilled", schemaVersion: 1,
      aggregateType: "library-hold", aggregateId: ready._id,
      payload: { holdId: ready._id, catalogRecordId, borrowerSubjectId }
    }, session);
    return { ...ready, status: "fulfilled" as const, active: false, fulfilledAt: now, pickupExpiresAt: null, updatedAt: now };
  }

  async promoteNextForItem(catalogRecordId: string, session: ClientSession) {
    const activeLoan = await this.loans.findOne({ catalogRecordId, status: "active" }, session);
    if (activeLoan) return null;
    const now = new Date();
    const expired = await this.holds.findOne({
      catalogRecordId, status: "ready", pickupExpiresAt: { $lte: now }
    }, session);
    if (expired) {
      const result = await this.holds.updateOne(
        { _id: expired._id, status: "ready" },
        { $set: { status: "expired", active: false, pickupExpiresAt: null, updatedAt: now, updatedBy: "system:library-holds" } },
        session
      );
      if (result.matchedCount === 1) {
        await this.outbox.append({
          eventType: "library.hold.expired", schemaVersion: 1,
          aggregateType: "library-hold", aggregateId: expired._id,
          payload: { holdId: expired._id, catalogRecordId, borrowerSubjectId: expired.borrowerSubjectId }
        }, session);
      }
    }
    const currentReady = await this.holds.findOne({ catalogRecordId, status: "ready" }, session);
    if (currentReady) return currentReady;
    const next = await this.holds.find({ catalogRecordId, status: "queued" }, session)
      .sort({ queueSequence: 1, _id: 1 }).limit(1).toArray();
    if (next.length === 0) return null;
    const hold = next[0];
    const pickupExpiresAt = new Date(now.getTime() + PICKUP_WINDOW_MS);
    const result = await this.holds.updateOne(
      { _id: hold._id, status: "queued" },
      { $set: { status: "ready", pickupExpiresAt, updatedAt: now, updatedBy: "system:library-holds" } },
      session
    );
    if (result.matchedCount !== 1) return null;
    await this.outbox.append({
      eventType: "library.hold.ready", schemaVersion: 1,
      aggregateType: "library-hold", aggregateId: hold._id,
      payload: { holdId: hold._id, catalogRecordId, pickupExpiresAt: pickupExpiresAt.toISOString() }
    }, session);
    return { ...hold, status: "ready" as const, pickupExpiresAt, updatedAt: now, updatedBy: "system:library-holds" };
  }
}

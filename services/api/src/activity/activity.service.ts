import { BadRequestException, Injectable } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantActivityEvent } from "./activity.types";

function boundedLimit(value: unknown): number {
  if (value === undefined) return 25;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,2})$/.test(value)) {
    throw new BadRequestException("Activity page size is invalid.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 50) {
    throw new BadRequestException("Activity page size must be between 1 and 50.");
  }
  return parsed;
}

@Injectable()
export class ActivityService {
  private readonly events;
  constructor(
    private readonly tenantContext: TenantContextService,
    collections: TenantMongoCollectionFactory
  ) {
    this.events = collections.forCollection<TenantActivityEvent>("tenant_activity_events");
  }

  async listMine(limitInput?: unknown) {
    const context = this.tenantContext.require();
    const limit = boundedLimit(limitInput);
    const items = await this.events.find({ subjectId: context.subjectId })
      .sort({ occurredAt: -1, _id: -1 })
      .limit(limit)
      .toArray();
    return {
      items: items.map(item => ({
        eventId: item._id,
        eventType: item.eventType,
        aggregateType: item.aggregateType,
        aggregateId: item.aggregateId,
        occurredAt: item.occurredAt.toISOString()
      })),
      limit
    };
  }
}

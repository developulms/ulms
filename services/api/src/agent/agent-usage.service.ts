import { Injectable } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { AgentUsageEvent } from "./agent-usage.types";

interface AgentUsageAggregate {
  _id: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  requests: number;
}

@Injectable()
export class AgentUsageService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get usage(): TenantMongoCollection<AgentUsageEvent> {
    return this.collections.forCollection<AgentUsageEvent>("agent_usage_events");
  }

  async getSummary() {
    const context = this.tenantContext.require();
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const byModel = await this.usage.aggregate<AgentUsageAggregate>([
      { $match: { ownerId: context.subjectId, occurredAt: { $gte: since } } },
      {
        $group: {
          _id: "$model",
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
          totalTokens: { $sum: "$totalTokens" },
          requests: { $sum: 1 }
        }
      },
      { $sort: { totalTokens: -1, _id: 1 } }
    ]).toArray();
    return {
      periodDays: 30,
      inputTokens: byModel.reduce((sum, row) => sum + row.inputTokens, 0),
      outputTokens: byModel.reduce((sum, row) => sum + row.outputTokens, 0),
      totalTokens: byModel.reduce((sum, row) => sum + row.totalTokens, 0),
      requests: byModel.reduce((sum, row) => sum + row.requests, 0),
      byModel: byModel.map(row => ({
        model: row._id,
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        totalTokens: row.totalTokens,
        requests: row.requests
      }))
    };
  }
}

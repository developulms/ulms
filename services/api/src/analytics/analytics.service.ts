import { BadRequestException, Injectable } from "@nestjs/common";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { EnrollmentOfferingCount, InstitutionalOperationalSummary, OperationalResourceCount } from "./analytics.types";

interface TenantResource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string;
  parentResourceId?: string; studentResourceId?: string;
}
const RESOURCE_TYPES = ["student", "staff", "course", "course_offering", "enrollment", "program", "department", "faculty"] as const;
const STATUS_VALUES = ["active", "draft", "archived", "closed", "completed", "cancelled", "suspended", "withdrawn"] as const;

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private authorizeRead() {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "institutional-analytics", id: context.tenantId, tenantId: context.tenantId },
      "analytics.report.read",
      { requiredPermissions: ["analytics.report.read"] }
    );
    return context;
  }

  async operationalSummary(): Promise<InstitutionalOperationalSummary> {
    this.authorizeRead();
    const rows = await this.collections.forCollection<TenantResource>("tenant_resource_registry").aggregate<{
      _id: { resourceType: string; status: string }; count: number
    }>([
      { $match: { resourceType: { $in: [...RESOURCE_TYPES] } } },
      { $group: { _id: { resourceType: "$resourceType", status: "$status" }, count: { $sum: 1 } } },
      { $sort: { "_id.resourceType": 1, "_id.status": 1 } },
      { $limit: 200 }
    ]).toArray();
    const byStatus: OperationalResourceCount[] = rows
      .filter(row => typeof row._id?.resourceType === "string" &&
        (RESOURCE_TYPES as readonly string[]).includes(row._id.resourceType) &&
        typeof row._id.status === "string" && (STATUS_VALUES as readonly string[]).includes(row._id.status) &&
        Number.isSafeInteger(row.count) && row.count >= 0)
      .map(row => ({ resourceType: row._id.resourceType, status: row._id.status, count: row.count }));
    const totals: Record<string, number> = Object.fromEntries(RESOURCE_TYPES.map(type => [type, 0]));
    for (const row of byStatus) totals[row.resourceType] += row.count;
    return { generatedAt: new Date().toISOString(), totals, byStatus };
  }

  async enrollmentByOffering(rawLimit?: string): Promise<{ generatedAt: string; items: EnrollmentOfferingCount[]; limit: number }> {
    this.authorizeRead();
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Report limit must be from 1 to 100.");
    }
    const rows = await this.collections.forCollection<TenantResource>("tenant_resource_registry").aggregate<{
      _id: string; activeEnrollments: number
    }>([
      { $match: { resourceType: "enrollment", status: "active", parentResourceId: { $type: "string" } } },
      { $group: { _id: "$parentResourceId", activeEnrollments: { $sum: 1 } } },
      { $sort: { activeEnrollments: -1, _id: 1 } },
      { $limit: limit }
    ]).toArray();
    return {
      generatedAt: new Date().toISOString(),
      items: rows.filter(row => typeof row._id === "string" &&
        Number.isSafeInteger(row.activeEnrollments) && row.activeEnrollments >= 0)
        .map(row => ({ courseOfferingId: row._id, activeEnrollments: row.activeEnrollments })),
      limit
    };
  }
}

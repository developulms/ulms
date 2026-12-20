import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
import { Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { CrossDomainSearchResponse, CrossDomainSearchResult, SearchDocument, SearchWorkspace } from "./search.types";

interface TenantResource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string;
}
const MAX_QUERY_LENGTH = 120;
const SOURCE_LIMIT = 20;
const SEARCH_SOURCES = [
  { name: "academic-courses", permission: "academic.course.read" },
  { name: "course-offerings", permission: "academic.course-offering.read" },
  { name: "library-catalog", permission: "library.catalog.read" },
  { name: "published-notices", permission: "communications.notice.read" },
  { name: "published-learning-content", permission: "learning.content.read" }
] as const;

function validText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 500;
}
function result(
  row: SearchDocument,
  domain: string,
  workspace: SearchWorkspace,
  subtitle: string
): CrossDomainSearchResult | null {
  if (!validText(row._id) || !validText(row.title) ||
      !(row.updatedAt instanceof Date) || !Number.isFinite(row.updatedAt.getTime())) return null;
  return {
    id: row._id,
    domain,
    title: row.title.slice(0, 240),
    subtitle: subtitle.slice(0, 200),
    workspace,
    updatedAt: row.updatedAt.toISOString()
  };
}

@Injectable()
export class CrossDomainSearchService {
  constructor(
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private permitted(permission: string, type: string, tenantId: string): boolean {
    try {
      this.authorization.assertCurrentAllowed(
        { type, tenantId },
        permission,
        { requiredPermissions: [permission] }
      );
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  async search(rawQuery: unknown, rawLimit?: unknown): Promise<CrossDomainSearchResponse> {
    if (typeof rawQuery !== "string" || rawQuery.trim().length < 2 ||
        rawQuery.trim().length > MAX_QUERY_LENGTH || /[\u0000-\u001f\u007f]/.test(rawQuery)) {
      throw new BadRequestException("Search query must contain 2–120 printable characters.");
    }
    const query = rawQuery.trim();
    const limit = rawLimit === undefined ? 25 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException("Search result limit must be from 1 to 50.");
    }
    const context = this.tenant.require();
    const perSource = Math.min(SOURCE_LIMIT, limit);
    const sourcesSearched: string[] = [];
    const tasks: Promise<CrossDomainSearchResult[]>[] = [];

    const run = async <T extends SearchDocument>(
      sourceName: string,
      permission: string,
      resourceType: string,
      collectionName: string,
      filter: Filter<T>,
      workspace: SearchWorkspace,
      domain: string,
      subtitle: (row: T) => string
    ): Promise<CrossDomainSearchResult[]> => {
      if (!this.permitted(permission, resourceType, context.tenantId)) return [];
      sourcesSearched.push(sourceName);
      const rows = await this.collections.forCollection<T>(collectionName)
        .find(filter).sort({ updatedAt: -1, _id: 1 }).limit(perSource).toArray();
      return rows.map(row => result(row, domain, workspace, subtitle(row)))
        .filter((item): item is CrossDomainSearchResult => item !== null);
    };

    tasks.push(run(
      "academic-courses", "academic.course.read", "academic-course", "academic_courses",
      { status: "active", $text: { $search: query } }, "courses", "Academic course",
      row => row.code ?? "Course"
    ));
    tasks.push(run(
      "course-offerings", "academic.course-offering.read", "course-offering", "academic_course_offerings",
      { status: "active", $text: { $search: query } }, "courses", "Course offering",
      row => row.code ?? "Course offering"
    ));
    tasks.push(run(
      "library-catalog", "library.catalog.read", "library-catalog", "library_catalog",
      { status: "active", $text: { $search: query } }, "library", "Library item",
      row => row.accessionNumber ?? row.creators?.slice(0, 2).join(", ") ?? "Library catalog"
    ));
    tasks.push(run(
      "published-notices", "communications.notice.read", "tenant-notice", "tenant_notices",
      { status: "published", $text: { $search: query } }, "communications", "Published notice",
      () => "Published institutional notice"
    ));

    const contentResults = async (): Promise<CrossDomainSearchResult[]> => {
      if (!this.permitted("learning.content.read", "learning-content", context.tenantId)) return [];
      sourcesSearched.push("published-learning-content");
      const rows = await this.collections.forCollection<SearchDocument>("learning_content_items")
        .find({ status: "published", $text: { $search: query } })
        .sort({ updatedAt: -1, _id: 1 }).limit(perSource).toArray();
      const offeringIds = [...new Set(rows.map(row => row.courseOfferingId).filter(validText))];
      if (!offeringIds.length) return [];
      const active = await this.collections.forCollection<TenantResource>("tenant_resource_registry")
        .find({ resourceType: "course_offering", status: "active", resourceId: { $in: offeringIds } })
        .limit(100).toArray();
      const activeIds = new Set(active.map(row => row.resourceId));
      return rows.filter(row => typeof row.courseOfferingId === "string" && activeIds.has(row.courseOfferingId))
        .map(row => result(row, "Published learning content", "learningContent", row.courseOfferingId ?? "Course content"))
        .filter((item): item is CrossDomainSearchResult => item !== null);
    };
    tasks.push(contentResults());

    const groups = await Promise.all(tasks);
    const results = groups.flat().sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt) || a.domain.localeCompare(b.domain) || a.title.localeCompare(b.title)
    ).slice(0, limit);
    return {
      query,
      generatedAt: new Date().toISOString(),
      sourcesSearched: [...new Set(sourcesSearched)].sort(),
      results,
      limit
    };
  }
}

const STATUSES = new Set(["DRAFT", "SCHEDULED", "PUBLISHED", "WITHDRAWN"]);
const VISIBILITIES = new Set(["INTERNAL", "PUBLIC"]);
function record(value) { return typeof value === "object" && value !== null && !Array.isArray(value); }
function iso(value, field) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new TypeError("Announcement " + field + " is invalid.");
  return new Date(value).toISOString();
}
export function validateAnnouncementListResponse(value, tenantId) {
  if (!record(value) || !Array.isArray(value.items) || !record(value.page)) throw new TypeError("Announcement list response is invalid.");
  if (!Number.isSafeInteger(value.page.total) || value.page.total < 0 ||
      !Number.isSafeInteger(value.page.limit) || value.page.limit < 1 || value.page.limit > 50 ||
      !Number.isSafeInteger(value.page.offset) || value.page.offset < 0 ||
      typeof value.page.hasMore !== "boolean") throw new TypeError("Announcement pagination metadata is invalid.");
  const items = value.items.map(item => {
    if (!record(item) || typeof item.id !== "string" || !item.id ||
        item.tenantId !== tenantId || !Number.isSafeInteger(item.version) || item.version < 1 ||
        !STATUSES.has(item.status) || !VISIBILITIES.has(item.visibility) ||
        typeof item.title !== "string" || !item.title.trim() || item.title.length > 180 ||
        typeof item.body !== "string" || !item.body.trim() || item.body.length > 20000 ||
        !Array.isArray(item.audience) || item.audience.length < 1 || typeof item.createdBy !== "string") {
      throw new TypeError("Announcement record is invalid or belongs to another tenant.");
    }
    const createdAt = iso(item.createdAt, "createdAt"), updatedAt = iso(item.updatedAt, "updatedAt");
    const publishAt = item.publishAt == null ? null : iso(item.publishAt, "publishAt");
    const publishedAt = item.publishedAt == null ? null : iso(item.publishedAt, "publishedAt");
    const withdrawnAt = item.withdrawnAt == null ? null : iso(item.withdrawnAt, "withdrawnAt");
    if (Date.parse(updatedAt) < Date.parse(createdAt) || (item.status === "PUBLISHED" && !publishedAt) ||
        (item.status === "WITHDRAWN" && !withdrawnAt)) throw new TypeError("Announcement lifecycle evidence is inconsistent.");
    return Object.freeze({ ...item, createdAt, updatedAt, publishAt, publishedAt, withdrawnAt });
  });
  return Object.freeze({ items: Object.freeze(items), page: Object.freeze({ ...value.page }) });
}

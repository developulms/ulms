const MATERIAL_TYPES = ["book", "journal", "thesis", "media", "digital"];
const ALLOWED_KEYS = new Set([
  "_id", "tenantId", "accessionNumber", "title", "creators", "materialType",
  "isbn", "subjects", "publicationYear", "status", "createdBy", "updatedBy",
  "createdAt", "updatedAt"
]);

function record(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype;
}

function isoDate(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

export function isLibraryCatalogRecord(value) {
  return record(value) &&
    Object.keys(value).every(key => ALLOWED_KEYS.has(key)) &&
    typeof value._id === "string" && value._id.length > 0 &&
    typeof value.tenantId === "string" && value.tenantId.length > 0 &&
    typeof value.accessionNumber === "string" && /^[A-Za-z0-9][A-Za-z0-9._/-]{1,63}$/.test(value.accessionNumber) &&
    typeof value.title === "string" && value.title.trim().length >= 1 && value.title.length <= 240 &&
    Array.isArray(value.creators) && value.creators.length <= 20 &&
    value.creators.every(item => typeof item === "string" && item.trim().length > 0 && item.length <= 160) &&
    MATERIAL_TYPES.includes(value.materialType) &&
    (value.isbn === undefined || (typeof value.isbn === "string" && /^[0-9Xx-]{10,17}$/.test(value.isbn))) &&
    Array.isArray(value.subjects) && value.subjects.length <= 30 &&
    value.subjects.every(item => typeof item === "string" && item.trim().length > 0 && item.length <= 80) &&
    (value.publicationYear === undefined || (Number.isInteger(value.publicationYear) && value.publicationYear >= 1400 && value.publicationYear <= new Date().getUTCFullYear() + 1)) &&
    ["active", "withdrawn"].includes(value.status) &&
    typeof value.createdBy === "string" && typeof value.updatedBy === "string" &&
    isoDate(value.createdAt) && isoDate(value.updatedAt);
}

export function parseLibraryCatalogList(value) {
  if (!record(value) || !Array.isArray(value.items) || value.items.length > 100 ||
      !Number.isInteger(value.limit) || value.limit < 1 || value.limit > 100 ||
      !value.items.every(isLibraryCatalogRecord)) {
    return { valid: false, items: [], tenantId: null };
  }
  const tenantIds = new Set(value.items.map(item => item.tenantId));
  if (tenantIds.size > 1) return { valid: false, items: [], tenantId: null };
  return {
    valid: true,
    items: value.items.filter(item => item.status === "active"),
    tenantId: tenantIds.size === 1 ? value.items[0].tenantId : null
  };
}

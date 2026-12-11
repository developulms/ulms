const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ENTITIES = new Set(["institution", "student", "course", "enrolment"]);
const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const boundedText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

export function isDemoDatasetInventory(value) {
  if (!Array.isArray(value) || value.length > 500) return false;
  const ids = new Set();
  return value.every(item => {
    if (!isObject(item) || typeof item.datasetId !== "string" || !UUID.test(item.datasetId) ||
        ids.has(item.datasetId) || !boundedText(item.name, 120) ||
        (item.environment !== undefined && !["TEST", "SANDBOX"].includes(item.environment)) ||
        typeof item.enabled !== "boolean" || typeof item.hidden !== "boolean" ||
        !Number.isSafeInteger(item.recordCount) || item.recordCount < 0 || item.recordCount > 10000000) return false;
    ids.add(item.datasetId);
    return true;
  });
}

export function isDemoDatasetInput(value) {
  if (!isObject(value) || typeof value.datasetId !== "string" || !UUID.test(value.datasetId) ||
      !boundedText(value.name, 120) || typeof value.description !== "string" || value.description.length > 1000 ||
      !["TEST", "SANDBOX"].includes(value.environment) || !Array.isArray(value.records) ||
      value.records.length < 1 || value.records.length > 5000) return false;
  const fixtureIds = new Set();
  return value.records.every(record => {
    if (!isObject(record) || !boundedText(record.fixtureId, 160) || fixtureIds.has(record.fixtureId) ||
        !ENTITIES.has(record.entityType) || record.demoOnly !== true ||
        !boundedText(record.displayName, 200) || !isObject(record.attributes) ||
        Object.keys(record.attributes).length > 100) return false;
    fixtureIds.add(record.fixtureId);
    return Object.entries(record.attributes).every(([key, attribute]) =>
      boundedText(key, 80) && (
        typeof attribute === "boolean" ||
        (typeof attribute === "string" && attribute.length <= 1000) ||
        (typeof attribute === "number" && Number.isFinite(attribute))
      )
    );
  });
}

export function isApprovalReference(value) {
  return isObject(value) && typeof value.approvalId === "string" && UUID.test(value.approvalId);
}

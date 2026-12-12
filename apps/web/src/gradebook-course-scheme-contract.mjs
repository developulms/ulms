export function buildCourseGradingSchemePayload(name, rows) {
  const normalizedName = typeof name === "string" ? name.trim() : "";
  if (normalizedName.length < 2 || normalizedName.length > 120) {
    throw new Error("Enter a grading scheme name between 2 and 120 characters.");
  }
  if (typeof rows !== "string" || rows.length > 4000) throw new Error("Enter between 2 and 20 grading bands.");
  const lines = rows.split("\n").map(line => line.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 20) throw new Error("Enter between 2 and 20 grading bands.");
  const bands = lines.map((line, index) => {
    const parts = line.split(",").map(value => value.trim());
    if (parts.length !== 3) throw new Error("Band " + (index + 1) + " must use grade,minimumPercentage,gradePoint.");
    const minimumPercentage = Number(parts[1]);
    const gradePoint = Number(parts[2]);
    if (!parts[0] || parts[0].length > 16 || !Number.isFinite(minimumPercentage) ||
        minimumPercentage < 0 || minimumPercentage > 100 ||
        !Number.isFinite(gradePoint) || gradePoint < 0 || gradePoint > 10) {
      throw new Error("Band " + (index + 1) + " contains an invalid grade, threshold or grade point.");
    }
    return { grade: parts[0], minimumPercentage, gradePoint };
  }).sort((a, b) => a.minimumPercentage - b.minimumPercentage);
  const grades = new Set();
  const thresholds = new Set();
  for (const band of bands) {
    if (grades.has(band.grade) || thresholds.has(band.minimumPercentage)) {
      throw new Error("Grade labels and percentage thresholds must be unique.");
    }
    grades.add(band.grade);
    thresholds.add(band.minimumPercentage);
  }
  if (bands[0].minimumPercentage !== 0) throw new Error("The first grading band must start at 0 percent.");
  return { name: normalizedName, bands };
}

export function isCourseGradingScheme(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["_id", "courseOfferingId", "version", "name", "bands", "status", "createdAt", "updatedAt", "activatedAt", "retiredAt", "retirementReason"].includes(key)) ||
      typeof value._id !== "string" || !value._id.trim() || value.courseOfferingId !== expectedOffering ||
      !Number.isSafeInteger(value.version) || value.version < 1 ||
      typeof value.name !== "string" || !value.name.trim() ||
      !["draft", "active", "retired"].includes(value.status) ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt)) ||
      !Array.isArray(value.bands) || value.bands.length < 2 || value.bands.length > 20) return false;
  const grades = new Set();
  const thresholds = new Set();
  let previous = -1;
  for (const band of value.bands) {
    if (!band || typeof band !== "object" || Array.isArray(band) ||
        Object.keys(band).some(key => !["grade", "minimumPercentage", "gradePoint"].includes(key)) ||
        typeof band.grade !== "string" || !band.grade.trim() || band.grade.length > 16 ||
        typeof band.minimumPercentage !== "number" || !Number.isFinite(band.minimumPercentage) ||
        band.minimumPercentage < 0 || band.minimumPercentage > 100 || band.minimumPercentage <= previous ||
        typeof band.gradePoint !== "number" || !Number.isFinite(band.gradePoint) || band.gradePoint < 0 || band.gradePoint > 10 ||
        grades.has(band.grade) || thresholds.has(band.minimumPercentage)) return false;
    previous = band.minimumPercentage;
    grades.add(band.grade);
    thresholds.add(band.minimumPercentage);
  }
  return value.bands[0].minimumPercentage === 0;
}

export function isCourseGradingSchemeList(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit"].includes(key)) ||
      value.limit !== 100 || !Array.isArray(value.items) || value.items.length > 100) return false;
  const ids = new Set();
  const versions = new Set();
  return value.items.every(item => {
    if (!isCourseGradingScheme(item, expectedOffering) || ids.has(item._id) || versions.has(item.version)) return false;
    ids.add(item._id);
    versions.add(item.version);
    return true;
  });
}

export function buildGradebookGradingSchemePayload(code, name, rows) {
  const normalizedCode = typeof code === "string" ? code.trim().toUpperCase() : "";
  const normalizedName = typeof name === "string" ? name.trim() : "";
  if (!/^[A-Z][A-Z0-9_-]{1,31}$/.test(normalizedCode) || normalizedName.length < 2 || normalizedName.length > 160) {
    throw new Error("Enter a scheme code and a name between 2 and 160 characters.");
  }
  if (typeof rows !== "string" || rows.length > 4000) throw new Error("Enter between 2 and 20 grade bands.");
  const lines = rows.split("\n").map(line => line.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 20) throw new Error("Enter between 2 and 20 grade bands.");
  const bands = lines.map((line, index) => {
    const parts = line.split(",").map(value => value.trim());
    if (parts.length !== 4) throw new Error("Band " + (index + 1) + " must use minimum%,maximum%,grade,gradePoint.");
    const minimum = Number(parts[0]);
    const maximum = Number(parts[1]);
    const gradePoint = Number(parts[3]);
    if (!Number.isFinite(minimum) || !Number.isFinite(maximum) ||
        Math.round(minimum * 100) !== minimum * 100 || Math.round(maximum * 100) !== maximum * 100 ||
        !parts[2] || parts[2].length > 8 || !Number.isFinite(gradePoint) || gradePoint < 0 || gradePoint > 10) {
      throw new Error("Band " + (index + 1) + " contains invalid percentages, grade or grade points.");
    }
    return {
      minimumBasisPoints: Math.round(minimum * 100),
      maximumBasisPoints: Math.round(maximum * 100),
      grade: parts[2],
      gradePoint
    };
  });
  let expectedMinimum = 0;
  const grades = new Set();
  for (const [index, band] of bands.entries()) {
    if (band.minimumBasisPoints !== expectedMinimum ||
        band.maximumBasisPoints <= band.minimumBasisPoints || band.maximumBasisPoints > 10000 ||
        grades.has(band.grade)) {
      throw new Error("Bands must be contiguous, non-overlapping, unique and cover 0–100 percent; the final band includes exactly 100.00%.");
    }
    grades.add(band.grade);
    expectedMinimum = band.maximumBasisPoints;
  }
  if (expectedMinimum !== 10000) throw new Error("The final band must end at 100 percent.");
  return { code: normalizedCode, name: normalizedName, bands };
}

export function isGradingSchemeList(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit"].includes(key)) ||
      !Array.isArray(value.items) || value.items.length > 100 || value.limit !== 100) return false;
  const ids = new Set();
  return value.items.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["_id", "code", "name", "version", "status", "bands", "createdBy", "createdAt", "updatedAt", "activatedBy", "activatedAt", "effectiveFrom", "retiredBy", "retiredAt", "retirementReason"].includes(key)) ||
        typeof item._id !== "string" || !item._id || ids.has(item._id) ||
        typeof item.code !== "string" || !/^[A-Z][A-Z0-9_-]{1,31}$/.test(item.code) ||
        typeof item.name !== "string" || !item.name ||
        !Number.isSafeInteger(item.version) || item.version < 1 ||
        !["draft", "active", "retired"].includes(item.status) ||
        !Array.isArray(item.bands) || item.bands.length < 2 || item.bands.length > 20 ||
        typeof item.updatedAt !== "string" || !Number.isFinite(Date.parse(item.updatedAt))) return false;
    ids.add(item._id);
    let next = 0;
    const grades = new Set();
    for (const band of item.bands) {
      if (Object.keys(band).some(key => !["minimumBasisPoints", "maximumBasisPoints", "grade", "gradePoint"].includes(key)) ||
          !Number.isSafeInteger(band.minimumBasisPoints) || !Number.isSafeInteger(band.maximumBasisPoints) ||
          band.minimumBasisPoints !== next || band.maximumBasisPoints <= next || band.maximumBasisPoints > 10000 ||
          typeof band.grade !== "string" || !band.grade || grades.has(band.grade) ||
          typeof band.gradePoint !== "number" || !Number.isFinite(band.gradePoint) || band.gradePoint < 0 || band.gradePoint > 10) return false;
      grades.add(band.grade);
      next = band.maximumBasisPoints;
    }
    if (next !== 10000) return false;
    return true;
  });
}

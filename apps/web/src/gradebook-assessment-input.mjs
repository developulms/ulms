const MAX_NAME_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 2000;
const EPSILON = 0.000001;

export function buildGradeAssessmentPayload(input, remainingWeight = 100) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const description = typeof input?.description === "string" ? input.description.trim() : "";
  const maxScore = Number(input?.maxScore);
  const weightPercentage = Number(input?.weight);
  const dueAtInput = typeof input?.dueAt === "string" ? input.dueAt.trim() : "";

  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new Error("ASSESSMENT_NAME_INVALID");
  }
  if (typeof input?.description !== "string" || description.length > MAX_DESCRIPTION_LENGTH) {
    if (input?.description !== undefined && input?.description !== "") throw new Error("ASSESSMENT_DESCRIPTION_INVALID");
  }
  if (!Number.isFinite(maxScore) || maxScore <= 0) {
    throw new Error("ASSESSMENT_MAX_SCORE_INVALID");
  }
  if (!Number.isFinite(weightPercentage) || weightPercentage <= 0 || weightPercentage > 100 ||
      !Number.isFinite(remainingWeight) || remainingWeight <= 0 ||
      weightPercentage > remainingWeight + EPSILON) {
    throw new Error("ASSESSMENT_WEIGHT_INVALID");
  }

  let dueAt;
  if (dueAtInput) {
    const parsed = new Date(dueAtInput);
    if (!Number.isFinite(parsed.getTime())) throw new Error("ASSESSMENT_DUE_DATE_INVALID");
    dueAt = parsed.toISOString();
  }

  return {
    name,
    ...(description ? { description } : {}),
    maxScore,
    weightPercentage,
    ...(dueAt ? { dueAt } : {})
  };
}

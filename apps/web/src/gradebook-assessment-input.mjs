const MAX_NAME_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 2000;
const EPSILON = 0.000001;

function parseAssessmentDueAt(value) {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})(?::(\\d{2})(?:\\.(\\d{1,3}))?)?(Z|[+-]\\d{2}:\\d{2})?$/.exec(value);
  if (!match) throw new Error("ASSESSMENT_DUE_DATE_INVALID");

  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "0", , zone = ""] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

  if (!daysInMonth || day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59) {
    throw new Error("ASSESSMENT_DUE_DATE_INVALID");
  }
  if (zone && zone !== "Z") {
    const offsetHours = Number(zone.slice(1, 3));
    const offsetMinutes = Number(zone.slice(4, 6));
    if (offsetHours > 14 || offsetMinutes > 59 || (offsetHours === 14 && offsetMinutes !== 0)) {
      throw new Error("ASSESSMENT_DUE_DATE_INVALID");
    }
  }

  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new Error("ASSESSMENT_DUE_DATE_INVALID");
  return parsed.toISOString();
}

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
  if (dueAtInput) dueAt = parseAssessmentDueAt(dueAtInput);

  return {
    name,
    ...(description ? { description } : {}),
    maxScore,
    weightPercentage,
    ...(dueAt ? { dueAt } : {})
  };
}

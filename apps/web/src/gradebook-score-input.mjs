const fail = code => { throw new TypeError(code); };
const ID = value => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);

export function buildGradebookScorePayload(rawScore, maximumScore, enrollmentId, expectedRevision) {
  if (typeof rawScore !== "string" || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(rawScore.trim())) fail("GRADEBOOK_SCORE_INVALID");
  const score = Number(rawScore.trim());
  if (!Number.isFinite(maximumScore) || maximumScore <= 0 || !Number.isFinite(score) || score < 0 || score > maximumScore) {
    fail("GRADEBOOK_SCORE_INVALID");
  }
  if (!ID(enrollmentId)) fail("GRADEBOOK_ENROLLMENT_INVALID");
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) fail("GRADEBOOK_REVISION_INVALID");
  return { score, expectedRevision };
}

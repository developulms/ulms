const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { GradebookService } = require("../dist/academic/gradebook.service");
const { BadRequestException, ConflictException, NotFoundException, ForbiddenException } = require("@nestjs/common");

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected) && "$in" in expected) {
      return expected.$in.includes(actual);
    }
    return actual instanceof Date && expected instanceof Date
      ? actual.getTime() === expected.getTime()
      : actual === expected;
  });
}

function setup({ assessmentStatus = "open", assessmentWeight = 100, enrollments, existingEntries = [], outboxFailure = false, permissions = ["academic.gradebook.score.read", "academic.gradebook.score.write", "academic.gradebook.assessment.submit", "academic.gradebook.assessment.moderate", "academic.gradebook.assessment.reopen", "academic.gradebook.results.publish", "academic.gradebook.course-results.read", "academic.gradebook.grading-scheme.read", "academic.gradebook.grading-scheme.create", "academic.gradebook.grading-scheme.activate", "academic.gradebook.grading-scheme.retire"] } = {}) {
  const tenant = new TenantContextService();
  const session = { id: "score-session" };
  const offerings = [{ _id: "offering-1", tenantId: "tenant-a", status: "active", gradebookGuardRevision: 0 }];
  const assessments = [{
    _id: "assessment-1", tenantId: "tenant-a", courseOfferingId: "offering-1",
    name: "Final", maxScore: 100, weightPercentage: assessmentWeight, status: assessmentStatus,
    createdBy: "lecturer-1", updatedBy: "lecturer-1",
    createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    scoreWriteGuardRevision: 0,
    ...(["submitted", "approved", "rejected", "published"].includes(assessmentStatus) ? { submittedBy: "lecturer-2", submittedAt: new Date("2026-12-02T00:00:00.000Z") } : {}),
    ...(["approved", "published"].includes(assessmentStatus) ? { moderatedBy: "moderator-1", moderatedAt: new Date("2026-12-03T00:00:00.000Z") } : {})
  }];
  const roster = enrollments ?? [
    { _id: "registry-1", tenantId: "tenant-a", resourceType: "enrollment", resourceId: "enroll-1", status: "active", parentResourceType: "course_offering", parentResourceId: "offering-1" },
    { _id: "registry-2", tenantId: "tenant-a", resourceType: "enrollment", resourceId: "enroll-2", status: "active", parentResourceType: "course_offering", parentResourceId: "offering-1" }
  ];
  const entries = existingEntries.map(entry => ({ tenantId: "tenant-a", ...entry }));
  const events = [];
  let shouldFailOutbox = outboxFailure;
  const moderationHistory = [];
  const gradingSchemes = [];
  const collections = {
    academic_course_offerings: {
      findOne: async filter => offerings.find(row => row.tenantId === tenant.tenantId && matches(row, filter)) ?? null,
      updateOne: async (filter, update, activeSession) => {
        assert.equal(activeSession, session);
        const row = offerings.find(item => matches(item, filter));
        if (!row) return { matchedCount: 0, modifiedCount: 0 };
        for (const [key, value] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + value;
        return { matchedCount: 1, modifiedCount: 1 };
      }
    },
    academic_grade_assessments: {
      findOne: async (filter) => assessments.find(row => row.tenantId === tenant.tenantId && matches(row, filter)) ?? null,
      find: (filter = {}) => {
        let limit = Infinity;
        const cursor = {
          sort() { return cursor; },
          limit(value) { limit = value; return cursor; },
          toArray: async () => assessments.filter(row => row.tenantId === tenant.tenantId && matches(row, filter)).slice(0, limit)
        };
        return cursor;
      },
      updateOne: async (filter, update, activeSession) => {
        assert.equal(activeSession, session);
        const row = assessments.find(item => item.tenantId === tenant.tenantId && matches(item, filter));
        if (!row) return { matchedCount: 0, modifiedCount: 0 };
        for (const [key, value] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + value;
        Object.assign(row, update.$set ?? {});
        for (const key of Object.keys(update.$unset ?? {})) delete row[key];
        return { matchedCount: 1, modifiedCount: 1 };
      }
    },
    tenant_resource_registry: {
      findOne: async filter => roster.find(row => row.tenantId === tenant.tenantId && matches(row, filter)) ?? null,
      find: (filter = {}) => ({
        sort() { return this; },
        limit(value) { this.max = value; return this; },
        toArray: async function() { return roster.filter(row => row.tenantId === tenant.tenantId && matches(row, filter)).slice(0, this.max ?? Infinity); }
      })
    },
    academic_grade_schemes: {
      findOne: async (filter = {}, activeSession) => {
        if (activeSession) assert.equal(activeSession, session);
        return gradingSchemes.find(row => row.tenantId === tenant.tenantId && matches(row, filter)) ?? null;
      },
      find: (filter = {}, activeSession) => {
        if (activeSession) assert.equal(activeSession, session);
        let limit = Infinity;
        let sortSpec = null;
        const cursor = {
          sort(spec) { sortSpec = spec; return cursor; },
          limit(value) { limit = value; return cursor; },
          toArray: async () => {
            const rows = gradingSchemes.filter(row => row.tenantId === tenant.tenantId && matches(row, filter));
            if (sortSpec) {
              const [[key, direction]] = Object.entries(sortSpec);
              rows.sort((a, b) => direction * ((a[key] ?? 0) < (b[key] ?? 0) ? -1 : (a[key] ?? 0) > (b[key] ?? 0) ? 1 : 0));
            }
            return rows.slice(0, limit);
          }
        };
        return cursor;
      },
      insertOne: async (document, activeSession) => {
        assert.equal(activeSession, session);
        if (gradingSchemes.some(row => row.tenantId === tenant.tenantId && row.courseOfferingId === document.courseOfferingId && row.version === document.version)) {
          const error = new Error("duplicate key"); error.code = 11000; throw error;
        }
        gradingSchemes.push(structuredClone(document));
        return { acknowledged: true };
      },
      updateOne: async (filter, update, activeSession) => {
        assert.equal(activeSession, session);
        const row = gradingSchemes.find(item => item.tenantId === tenant.tenantId && matches(item, filter));
        if (!row) return { matchedCount: 0, modifiedCount: 0 };
        Object.assign(row, update.$set ?? {});
        for (const key of Object.keys(update.$unset ?? {})) delete row[key];
        return { matchedCount: 1, modifiedCount: 1 };
      }
    },
    academic_grade_assessment_moderation_history: {
      find: (filter = {}) => {
        let limit = Infinity;
        const cursor = {
          sort() { return cursor; },
          limit(value) { limit = value; return cursor; },
          toArray: async () => moderationHistory.filter(row => row.tenantId === tenant.tenantId && matches(row, filter)).slice(0, limit)
        };
        return cursor;
      },
      insertOne: async (document, activeSession) => {
        assert.equal(activeSession, session);
        moderationHistory.push({ ...document, tenantId: "tenant-a" });
        return { acknowledged: true };
      }
    },
    academic_grade_assessment_entries: {
      findOne: async filter => {
        const row = entries.find(item => item.tenantId === tenant.tenantId && matches(item, filter));
        return row ? structuredClone(row) : null;
      },
      find: (filter = {}) => {
        let limit = Infinity;
        const cursor = { sort() { return cursor; }, limit(value) { limit = value; return cursor; },
          toArray: async () => entries.filter(row => row.tenantId === tenant.tenantId && matches(row, filter)).slice(0, limit) };
        return cursor;
      },
      insertOne: async (document, activeSession) => {
        assert.equal(activeSession, session);
        if (entries.some(row => row.assessmentId === document.assessmentId && row.enrollmentId === document.enrollmentId)) {
          const error = new Error("duplicate key"); error.code = 11000; throw error;
        }
        entries.push({ ...document, tenantId: "tenant-a" });
        return { acknowledged: true };
      },
      updateOne: async (filter, update, activeSession) => {
        assert.equal(activeSession, session);
        const row = entries.find(item => item.tenantId === tenant.tenantId && matches(item, filter));
        if (!row) return { matchedCount: 0, modifiedCount: 0 };
        Object.assign(row, update.$set ?? {});
        for (const [key, value] of Object.entries(update.$inc ?? {})) row[key] = (row[key] ?? 0) + value;
        return { matchedCount: 1, modifiedCount: 1 };
      }
    }
  };
  const collectionsFactory = { forCollection: name => {
    if (!collections[name]) throw new Error("Unexpected collection " + name);
    return collections[name];
  } };
  const mongo = {
    withTransaction: async callback => {
      const backups = [offerings, assessments, entries, events, moderationHistory, gradingSchemes].map(rows => structuredClone(rows));
      try { return await callback(session); }
      catch (error) {
        for (const [target, backup] of [[offerings, backups[0]], [assessments, backups[1]], [entries, backups[2]], [events, backups[3]], [moderationHistory, backups[4]], [gradingSchemes, backups[5]]]) {
          target.splice(0, target.length, ...backup);
        }
        throw error;
      }
    }
  };
  const outbox = { append: async (event, activeSession) => {
    assert.equal(activeSession, session);
    if (shouldFailOutbox) throw new Error("outbox failure");
    events.push(event);
    return "outbox-event";
  } };
  const service = new GradebookService(
    mongo, tenant, new AuthorizationService(tenant), outbox, collectionsFactory
  );
  const runAs = (subjectId, callback) => tenant.run({
    tenantId: "tenant-a",
    subjectId,
    principal: { subjectId, tenantIds: ["tenant-a"], permissions }
  }, callback);
  const run = callback => runAs("lecturer-1", callback);
  return { service, run, runAs, offerings, assessments, entries, events, moderationHistory, gradingSchemes, setOutboxFailure: value => { shouldFailOutbox = value; } };
}



test("creates immutable course-offering grading scheme versions with strict band validation", async () => {
  const { service, run, gradingSchemes, events } = setup();
  await assert.rejects(run(() => service.createGradingScheme("offering-1", {
    name: "Bad scale", bands: [{ grade: "A", minimumPercentage: 10, gradePoint: 4 }, { grade: "B", minimumPercentage: 50, gradePoint: 3 }]
  })), BadRequestException);
  await assert.rejects(run(() => service.createGradingScheme("offering-1", {
    name: "Bad scale", bands: [{ grade: "A", minimumPercentage: 0, gradePoint: 4 }, { grade: "A", minimumPercentage: 50, gradePoint: 3 }]
  })), BadRequestException);
  const first = await run(() => service.createGradingScheme("offering-1", {
    name: "Institutional scale", bands: [
      { grade: "A", minimumPercentage: 80, gradePoint: 4 },
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "B", minimumPercentage: 60, gradePoint: 3 }
    ]
  }));
  const second = await run(() => service.createGradingScheme("offering-1", {
    name: "Revised institutional scale", bands: [
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "A", minimumPercentage: 85, gradePoint: 4 }
    ]
  }));
  assert.equal(first.version, 1);
  assert.equal(second.version, 2);
  assert.deepEqual(first.bands.map(item => item.minimumPercentage), [0, 60, 80]);
  assert.equal(first.status, "draft");
  assert.equal(gradingSchemes.length, 2);
  assert.equal(events.at(-1).eventType, "academic.gradebook.grading-scheme.created");
});

test("activates a draft grading scheme atomically and retires the prior active version", async () => {
  const { service, run, gradingSchemes, events } = setup();
  const first = await run(() => service.createGradingScheme("offering-1", {
    name: "First", bands: [{ grade: "F", minimumPercentage: 0, gradePoint: 0 }, { grade: "A", minimumPercentage: 80, gradePoint: 4 }]
  }));
  const second = await run(() => service.createGradingScheme("offering-1", {
    name: "Second", bands: [{ grade: "F", minimumPercentage: 0, gradePoint: 0 }, { grade: "A", minimumPercentage: 85, gradePoint: 4 }]
  }));
  await run(() => service.activateGradingScheme("offering-1", first.gradingSchemeId));
  const result = await run(() => service.activateGradingScheme("offering-1", second.gradingSchemeId));
  assert.equal(result.status, "active");
  assert.equal(gradingSchemes.find(row => row._id === first.gradingSchemeId).status, "retired");
  assert.equal(gradingSchemes.find(row => row._id === second.gradingSchemeId).status, "active");
  assert.equal(gradingSchemes.filter(row => row.status === "active").length, 1);
  assert.equal(events.at(-1).eventType, "academic.gradebook.grading-scheme.activated");
});

test("grading scheme activation rejects unknown drafts and rolls back if outbox append fails", async () => {
  const missing = setup();
  await assert.rejects(missing.run(() => missing.service.activateGradingScheme("offering-1", "00000000-0000-4000-8000-000000000001")), NotFoundException);
  const failed = setup();
  const draft = await failed.run(() => failed.service.createGradingScheme("offering-1", {
    name: "Scale", bands: [{ grade: "F", minimumPercentage: 0, gradePoint: 0 }, { grade: "A", minimumPercentage: 80, gradePoint: 4 }]
  }));
  failed.setOutboxFailure(true);
  await assert.rejects(failed.run(() => failed.service.activateGradingScheme("offering-1", draft.gradingSchemeId)), /outbox failure/);
  assert.equal(failed.gradingSchemes[0].status, "draft");
});

test("retires only the active grading scheme and requires the dedicated permission", async () => {
  const { service, run, gradingSchemes, events } = setup();
  const draft = await run(() => service.createGradingScheme("offering-1", {
    name: "Scale", bands: [{ grade: "F", minimumPercentage: 0, gradePoint: 0 }, { grade: "A", minimumPercentage: 80, gradePoint: 4 }]
  }));
  await assert.rejects(run(() => service.retireGradingScheme("offering-1", draft.gradingSchemeId)), ConflictException);
  await run(() => service.activateGradingScheme("offering-1", draft.gradingSchemeId));
  const result = await run(() => service.retireGradingScheme("offering-1", draft.gradingSchemeId));
  assert.equal(result.status, "retired");
  assert.equal(gradingSchemes[0].status, "retired");
  assert.equal(events.at(-1).eventType, "academic.gradebook.grading-scheme.retired");
  const denied = setup({ permissions: ["academic.gradebook.read"] });
  await assert.rejects(denied.run(() => denied.service.listGradingSchemes("offering-1")), ForbiddenException);
});

test("weighted course results map to the explicitly active scheme and preserve percentage-only output otherwise", async () => {
  const mapped = setup({
    assessmentStatus: "published",
    existingEntries: [
      { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 85, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
      { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
    ]
  });
  const scheme = await mapped.run(() => mapped.service.createGradingScheme("offering-1", {
    name: "Scale", bands: [
      { grade: "F", minimumPercentage: 0, gradePoint: 0 },
      { grade: "B", minimumPercentage: 60, gradePoint: 3 },
      { grade: "A", minimumPercentage: 80, gradePoint: 4 }
    ]
  }));
  await mapped.run(() => mapped.service.activateGradingScheme("offering-1", scheme.gradingSchemeId));
  const result = await mapped.run(() => mapped.service.calculateCourseResults("offering-1"));
  assert.equal(result.gradingScheme.gradingSchemeId, scheme.gradingSchemeId);
  assert.deepEqual(result.items, [
    { enrollmentId: "enroll-1", weightedPercentage: 85, grade: "A", gradePoint: 4 },
    { enrollmentId: "enroll-2", weightedPercentage: 50, grade: "F", gradePoint: 0 }
  ]);
  const unconfigured = setup({
    assessmentStatus: "published",
    existingEntries: [
      { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 85, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
      { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
    ]
  });
  const plain = await unconfigured.run(() => unconfigured.service.calculateCourseResults("offering-1"));
  assert.equal(plain.gradingScheme, null);
  assert.equal(plain.items[0].grade, undefined);
});

test("publishes only independently approved assessments and appends the publication event transactionally", async () => {
  const { service, run, assessments, events } = setup({ assessmentStatus: "approved" });
  const result = await run(() => service.publishAssessment("offering-1", "assessment-1"));
  assert.equal(result.status, "published");
  assert.equal(result.assessmentId, "assessment-1");
  assert.equal(assessments[0].status, "published");
  assert.equal(assessments[0].publishedBy, "lecturer-1");
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.published");
});

test("publication rejects unapproved work, missing or non-independent attribution and rolls back on outbox failure", async () => {
  const open = setup({ assessmentStatus: "open" });
  await assert.rejects(open.run(() => open.service.publishAssessment("offering-1", "assessment-1")), ConflictException);
  const sameActor = setup({ assessmentStatus: "approved" });
  sameActor.assessments[0].moderatedBy = sameActor.assessments[0].submittedBy;
  await assert.rejects(sameActor.run(() => sameActor.service.publishAssessment("offering-1", "assessment-1")), ConflictException);
  const failed = setup({ assessmentStatus: "approved", outboxFailure: true });
  await assert.rejects(failed.run(() => failed.service.publishAssessment("offering-1", "assessment-1")), /outbox failure/);
  assert.equal(failed.assessments[0].status, "approved");
});

test("weighted course results use only published assessments and exact active-roster score coverage", async () => {
  const { service, run, events } = setup({
    assessmentStatus: "published",
    existingEntries: [
      { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
      { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 100, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
    ]
  });
  const result = await run(() => service.calculateCourseResults("offering-1"));
  assert.equal(result.assessmentCount, 1);
  assert.deepEqual(result.assessmentIds, ["assessment-1"]);
  assert.equal(result.gradingScheme, null);
  assert.deepEqual(result.items, [
    { enrollmentId: "enroll-1", weightedPercentage: 50 },
    { enrollmentId: "enroll-2", weightedPercentage: 100 }
  ]);
  assert.equal(result.limit, 200);
  assert.equal(events.at(-1).eventType, "academic.gradebook.course-results.calculated");
});

test("weighted results reject missing published assessments, incomplete weights, roster drift and invalid scores", async () => {
  const noPublished = setup({ assessmentStatus: "open" });
  await assert.rejects(noPublished.run(() => noPublished.service.calculateCourseResults("offering-1")), BadRequestException);
  const badWeight = setup({ assessmentStatus: "published", assessmentWeight: 90 });
  await assert.rejects(badWeight.run(() => badWeight.service.calculateCourseResults("offering-1")), ConflictException);
  const missing = setup({ assessmentStatus: "published", existingEntries: [
    { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
  ] });
  await assert.rejects(missing.run(() => missing.service.calculateCourseResults("offering-1")), ConflictException);
  const extra = setup({ assessmentStatus: "published", existingEntries: [
    { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
    { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 100, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
    { _id: "entry-3", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-outsider", score: 100, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
  ] });
  await assert.rejects(extra.run(() => extra.service.calculateCourseResults("offering-1")), ConflictException);
  const invalid = setup({ assessmentStatus: "published", existingEntries: [
    { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 150, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
    { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 100, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
  ] });
  await assert.rejects(invalid.run(() => invalid.service.calculateCourseResults("offering-1")), ConflictException);
});

test("weighted result calculation requires its dedicated permission and rolls back its outbox event", async () => {
  const denied = setup({ assessmentStatus: "published", permissions: ["academic.gradebook.read"] });
  await assert.rejects(denied.run(() => denied.service.calculateCourseResults("offering-1")), ForbiddenException);
  const failed = setup({ assessmentStatus: "published", outboxFailure: true, existingEntries: [
    { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 50, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() },
    { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 100, status: "draft", revision: 1, createdAt: new Date(), updatedAt: new Date() }
  ] });
  await assert.rejects(failed.run(() => failed.service.calculateCourseResults("offering-1")), /outbox failure/);
  assert.equal(failed.events.length, 0);
});

test("score register returns bounded active enrollment rows and transactionally audits its read", async () => {
  const { service, run, events } = setup({
    existingEntries: [{
      _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1",
      enrollmentId: "enroll-1", score: 82, status: "draft", revision: 3,
      createdBy: "lecturer-1", updatedBy: "lecturer-1",
      createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-02T00:00:00.000Z")
    }]
  });
  const result = await run(() => service.listAssessmentEntries("offering-1", "assessment-1"));
  assert.equal(result.maxScore, 100);
  assert.deepEqual(result.items.map(item => [item.enrollmentId, item.score, item.revision, item.status]), [
    ["enroll-1", 82, 3, "draft"],
    ["enroll-2", null, 0, "empty"]
  ]);
  assert.equal(events[0].eventType, "academic.gradebook.scores.read");
  assert.equal(events[0].payload.actorSubjectId, "lecturer-1");
});

test("draft score save creates a tenant-scoped entry and updates the shared assessment serialization guard", async () => {
  const { service, run, assessments, entries, events } = setup();
  const saved = await run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 87.5, expectedRevision: 0
  }));
  assert.equal(saved.score, 87.5);
  assert.equal(saved.revision, 1);
  assert.equal(saved.status, "draft");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].tenantId, "tenant-a");
  assert.equal(assessments[0].scoreWriteGuardRevision, 1);
  assert.equal(events[0].eventType, "academic.gradebook.score.draft.saved");
  assert.equal(events[0].payload.revision, 1);
});

test("draft score save enforces finite non-negative scores, maximum score and valid revisions", async () => {
  const { service, run, entries } = setup();
  for (const score of [-1, 101, NaN, Infinity, "50"]) {
    await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
      score, expectedRevision: 0
    })), BadRequestException);
  }
  for (const expectedRevision of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, "0"]) {
    await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
      score: 50, expectedRevision
    })), BadRequestException);
  }
  assert.equal(entries.length, 0);
});

test("draft score save rejects inactive, foreign or mismatched enrollment references", async () => {
  const { service, run, entries } = setup({
    enrollments: [{ _id: "foreign", tenantId: "tenant-b", resourceType: "enrollment", resourceId: "enroll-foreign", status: "active", parentResourceType: "course_offering", parentResourceId: "offering-1" }]
  });
  await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-foreign", {
    score: 50, expectedRevision: 0
  })), NotFoundException);
  assert.equal(entries.length, 0);
});

test("draft score save rejects assessments that are no longer open", async () => {
  const { service, run, entries } = setup({ assessmentStatus: "submitted" });
  await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 50, expectedRevision: 0
  })), ConflictException);
  assert.equal(entries.length, 0);
});

test("draft score save uses optimistic revision checks and increments revisions on updates", async () => {
  const existing = {
    _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1",
    enrollmentId: "enroll-1", score: 70, status: "draft", revision: 2,
    createdBy: "lecturer-1", updatedBy: "lecturer-1",
    createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-01T00:00:00.000Z")
  };
  const { service, run, entries } = setup({ existingEntries: [existing] });
  await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 80, expectedRevision: 1
  })), ConflictException);
  const updated = await run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 80, expectedRevision: 2
  }));
  assert.equal(updated.score, 80);
  assert.equal(updated.revision, 3);
  assert.equal(entries[0].score, 80);
  assert.equal(entries[0].revision, 3);
});

test("draft score and parent serialization guard roll back when outbox append fails", async () => {
  const { service, run, assessments, entries, events } = setup({ outboxFailure: true });
  await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 50, expectedRevision: 0
  })), /outbox failure/);
  assert.equal(entries.length, 0);
  assert.equal(assessments[0].scoreWriteGuardRevision, 0);
  assert.equal(events.length, 0);
});

test("score register rejects rosters above the supported page bound without truncating", async () => {
  const enrollments = Array.from({ length: 201 }, (_, index) => ({
    _id: "registry-" + index, tenantId: "tenant-a", resourceType: "enrollment",
    resourceId: "enroll-" + index, status: "active",
    parentResourceType: "course_offering", parentResourceId: "offering-1"
  }));
  const { service, run, events } = setup({ enrollments });
  await assert.rejects(run(() => service.listAssessmentEntries("offering-1", "assessment-1")), ConflictException);
  assert.equal(events.length, 0);
});

test("score register and score writes require their distinct permissions", async () => {
  const readDenied = setup({ permissions: ["academic.gradebook.score.write"] });
  await assert.rejects(readDenied.run(() => readDenied.service.listAssessmentEntries("offering-1", "assessment-1")), ForbiddenException);
  const writeDenied = setup({ permissions: ["academic.gradebook.score.read"] });
  await assert.rejects(writeDenied.run(() => writeDenied.service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 50, expectedRevision: 0
  })), ForbiddenException);
});


test("assessment submission requires a complete bounded active-enrollment score register and freezes score writes", async () => {
  const existingEntries = [
    { _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 82, status: "draft", revision: 1, createdBy: "lecturer-1", updatedBy: "lecturer-1", createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-02T00:00:00.000Z") },
    { _id: "entry-2", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-2", score: 91, status: "draft", revision: 1, createdBy: "lecturer-1", updatedBy: "lecturer-1", createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-02T00:00:00.000Z") }
  ];
  const { service, run, assessments, events } = setup({ existingEntries });
  const result = await run(() => service.submitAssessment("offering-1", "assessment-1"));
  assert.equal(result.status, "submitted");
  assert.equal(result.submittedCount, 2);
  assert.equal(assessments[0].status, "submitted");
  assert.equal(assessments[0].submittedBy, "lecturer-1");
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.submitted");
  await assert.rejects(run(() => service.saveDraftScore("offering-1", "assessment-1", "enroll-1", {
    score: 90, expectedRevision: 1
  })), ConflictException);
});

test("assessment submission rejects incomplete, empty and oversized rosters without changing assessment state", async () => {
  const incomplete = setup({ existingEntries: [{
    _id: "entry-1", courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId: "enroll-1", score: 82, status: "draft", revision: 1, createdBy: "lecturer-1", updatedBy: "lecturer-1", createdAt: new Date(), updatedAt: new Date()
  }] });
  await assert.rejects(incomplete.run(() => incomplete.service.submitAssessment("offering-1", "assessment-1")), ConflictException);
  assert.equal(incomplete.assessments[0].status, "open");
  assert.equal(incomplete.events.length, 0);

  const empty = setup({ enrollments: [] });
  await assert.rejects(empty.run(() => empty.service.submitAssessment("offering-1", "assessment-1")), ConflictException);
  assert.equal(empty.assessments[0].status, "open");

  const oversized = setup({ enrollments: Array.from({ length: 201 }, (_, index) => ({
    _id: "registry-" + index, tenantId: "tenant-a", resourceType: "enrollment", resourceId: "enroll-" + index,
    status: "active", parentResourceType: "course_offering", parentResourceId: "offering-1"
  })) });
  await assert.rejects(oversized.run(() => oversized.service.submitAssessment("offering-1", "assessment-1")), ConflictException);
  assert.equal(oversized.assessments[0].status, "open");
});

test("assessment submission rolls back when the transactional outbox fails and requires its own permission", async () => {
  const existingEntries = ["enroll-1", "enroll-2"].map((enrollmentId, index) => ({
    _id: "entry-" + index, courseOfferingId: "offering-1", assessmentId: "assessment-1", enrollmentId, score: 70 + index,
    status: "draft", revision: 1, createdBy: "lecturer-1", updatedBy: "lecturer-1", createdAt: new Date(), updatedAt: new Date()
  }));
  const failed = setup({ existingEntries, outboxFailure: true });
  await assert.rejects(failed.run(() => failed.service.submitAssessment("offering-1", "assessment-1")), /outbox failure/);
  assert.equal(failed.assessments[0].status, "open");
  assert.equal(failed.events.length, 0);

  const denied = setup({ permissions: ["academic.gradebook.score.read"] });
  await assert.rejects(denied.run(() => denied.service.submitAssessment("offering-1", "assessment-1")), ForbiddenException);
});


test("moderation requires a different reviewer, a current submitted revision and a reason when returning", async () => {
  const { service, run, runAs, assessments, events, moderationHistory } = setup({ assessmentStatus: "submitted" });
  const expectedUpdatedAt = assessments[0].updatedAt.toISOString();
  await assert.rejects(runAs("lecturer-2", () => service.moderateAssessment("offering-1", "assessment-1", {
    decision: "approve", expectedUpdatedAt
  })), ConflictException);
  await assert.rejects(runAs("lecturer-2", () => service.moderateAssessment("offering-1", "assessment-1", {
    decision: "return", note: "Fix this", expectedUpdatedAt
  })), BadRequestException);
  const result = await runAs("moderator-1", () => service.moderateAssessment("offering-1", "assessment-1", {
    decision: "return", note: "Please correct the missing evidence.", expectedUpdatedAt
  }));
  assert.equal(result.status, "rejected");
  assert.equal(assessments[0].moderatedBy, "moderator-1");
  assert.equal(moderationHistory.length, 1);
  assert.equal(moderationHistory[0].decision, "returned");
  assert.equal(moderationHistory[0].submittedBy, "lecturer-2");
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.moderation.returned");
});

test("moderation approval writes immutable history and outbox atomically and rejects stale revisions", async () => {
  const { service, runAs, assessments, events, moderationHistory } = setup({ assessmentStatus: "submitted" });
  const expectedUpdatedAt = assessments[0].updatedAt.toISOString();
  await assert.rejects(runAs("moderator-1", () => service.moderateAssessment("offering-1", "assessment-1", {
    decision: "approve", expectedUpdatedAt: "2026-11-30T00:00:00.000Z"
  })), ConflictException);
  const result = await runAs("moderator-1", () => service.moderateAssessment("offering-1", "assessment-1", {
    decision: "approve", expectedUpdatedAt
  }));
  assert.equal(result.status, "approved");
  assert.equal(moderationHistory[0].decision, "approved");
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.moderation.approved");
  const failed = setup({ assessmentStatus: "submitted", outboxFailure: true });
  const failedVersion = failed.assessments[0].updatedAt.toISOString();
  await assert.rejects(failed.runAs("moderator-1", () => failed.service.moderateAssessment("offering-1", "assessment-1", {
    decision: "approve", expectedUpdatedAt: failedVersion
  })), /outbox failure/);
  assert.equal(failed.assessments[0].status, "submitted");
  assert.equal(failed.moderationHistory.length, 0);
});

test("moderation history is tenant-scoped, bounded and permission-controlled", async () => {
  const { service, runAs, assessments, moderationHistory } = setup({ assessmentStatus: "submitted" });
  moderationHistory.push({
    _id: "history-1", tenantId: "tenant-a", courseOfferingId: "offering-1", assessmentId: "assessment-1",
    decision: "approved", fromStatus: "submitted", toStatus: "approved", actorSubjectId: "moderator-1",
    submittedBy: "lecturer-2", createdAt: new Date()
  });
  const history = await runAs("moderator-1", () => service.listModerationHistory("offering-1", "assessment-1"));
  assert.equal(history.items.length, 1);
  assert.equal(history.items[0].tenantId, undefined);
  const denied = setup({ assessmentStatus: "submitted", permissions: ["academic.gradebook.read"] });
  await assert.rejects(denied.runAs("moderator-1", () => denied.service.listModerationHistory("offering-1", "assessment-1")), ForbiddenException);
});


test("returned assessment can be reopened only by its original submitter with a reason and current revision", async () => {
  const { service, runAs, assessments, moderationHistory, events } = setup({ assessmentStatus: "rejected" });
  const expectedUpdatedAt = assessments[0].updatedAt.toISOString();
  await assert.rejects(runAs("moderator-1", () => service.reopenRejectedAssessment("offering-1", "assessment-1", {
    reason: "Please reopen the assessment.", expectedUpdatedAt
  })), ConflictException);
  await assert.rejects(runAs("lecturer-2", () => service.reopenRejectedAssessment("offering-1", "assessment-1", {
    reason: "short", expectedUpdatedAt
  })), BadRequestException);
  const result = await runAs("lecturer-2", () => service.reopenRejectedAssessment("offering-1", "assessment-1", {
    reason: "The requested corrections have been prepared.", expectedUpdatedAt
  }));
  assert.equal(result.status, "open");
  assert.equal(assessments[0].status, "open");
  assert.equal(assessments[0].submittedBy, undefined);
  assert.equal(assessments[0].moderatedBy, undefined);
  assert.equal(moderationHistory[0].decision, "reopened");
  assert.equal(events.at(-1).eventType, "academic.gradebook.assessment.reopened");
});

test("reopening rejects stale assessment versions and rolls back when outbox append fails", async () => {
  const stale = setup({ assessmentStatus: "rejected" });
  await assert.rejects(stale.runAs("lecturer-2", () => stale.service.reopenRejectedAssessment("offering-1", "assessment-1", {
    reason: "The requested corrections have been prepared.", expectedUpdatedAt: "2026-11-30T00:00:00.000Z"
  })), ConflictException);
  const failed = setup({ assessmentStatus: "rejected", outboxFailure: true });
  const expectedUpdatedAt = failed.assessments[0].updatedAt.toISOString();
  await assert.rejects(failed.runAs("lecturer-2", () => failed.service.reopenRejectedAssessment("offering-1", "assessment-1", {
    reason: "The requested corrections have been prepared.", expectedUpdatedAt
  })), /outbox failure/);
  assert.equal(failed.assessments[0].status, "rejected");
  assert.equal(failed.moderationHistory.length, 0);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoClient } = require("mongodb");
const { randomUUID } = require("node:crypto");

test("agent worker database role grants conversation writes and narrowly scoped institutional reads", {
  skip: !process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_ADMIN_URI
}, async () => {
  const adminUri = process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_ADMIN_URI;
  const databaseName = (process.env.SYSTEM_WORKER_MONGODB_AUTH_TEST_DATABASE ?? "ulms_worker_auth_integration_test") + "_agent_worker";
  const roleName = "ulmsAgentWorker";
  const userName = "agent_worker_ci_" + process.pid;
  const tenantId = "tenant-" + process.pid;
  const subjectId = "user-" + process.pid;
  const password = randomUUID() + randomUUID();
  const admin = new MongoClient(adminUri);
  let worker;
  let adminConnected = false;
  const adminDb = () => admin.db(databaseName);

  try {
    await admin.connect();
    adminConnected = true;
    const privileges = [
      { resource: { db: databaseName, collection: "agent_conversations" }, actions: ["find", "update"] },
      { resource: { db: databaseName, collection: "agent_messages" }, actions: ["find", "insert", "update"] },
      { resource: { db: databaseName, collection: "agent_usage_records" }, actions: ["insert"] },
      { resource: { db: databaseName, collection: "tenant_memberships" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "tenant_registry" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "tenant_student_identity_links" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "tenant_resource_registry" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_courses" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_curricula" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_calendars" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_course_offerings" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_organizations" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "academic_grade_assessments" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "admissions_intakes" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "learning_assignments" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "learning_submissions" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "agent_approvals" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "agent_approval_consumptions" }, actions: ["insert"] },
      { resource: { db: databaseName, collection: "agent_memory_preferences" }, actions: ["find"] },
      { resource: { db: databaseName, collection: "agent_memories" }, actions: ["find"] }
    ];
    const existingRole = await adminDb().command({ rolesInfo: { role: roleName, db: databaseName }, showPrivileges: true });
    if (existingRole.roles?.length) {
      await adminDb().command({ updateRole: roleName, privileges, roles: [] });
    } else {
      await adminDb().command({ createRole: roleName, privileges, roles: [] });
    }
    for (const name of ["agent_conversations", "agent_messages", "agent_usage_records", "tenant_memberships", "tenant_registry", "tenant_student_identity_links", "tenant_resource_registry", "academic_courses", "academic_curricula", "academic_calendars", "academic_course_offerings", "academic_organizations", "academic_grade_assessments", "admissions_intakes", "learning_assignments", "learning_submissions", "agent_approvals", "agent_approval_consumptions", "agent_memory_preferences", "agent_memories", "platform_audit_events", "outbox_events"]) {
      const exists = await adminDb().listCollections({ name }, { nameOnly: true }).hasNext();
      if (!exists) await adminDb().createCollection(name);
    }
    await adminDb().collection("agent_conversations").insertOne({
      _id: "conversation-" + process.pid, tenantId: "tenant-a", ownerId: "user-a", status: "active"
    });
    await adminDb().collection("agent_messages").insertOne({
      _id: "message-" + process.pid, tenantId: "tenant-a", conversationId: "conversation-" + process.pid,
      ownerId: "user-a", role: "user", content: "hello", status: "received", createdAt: new Date()
    });
    await adminDb().collection("tenant_memberships").insertOne({
      subjectId, tenantId, status: "active",
      roles: ["lecturer"], permissions: ["academic.course.read"]
    });
    await adminDb().collection("tenant_student_identity_links").insertOne({
      _id: "student-link-" + process.pid, tenantId, subjectId, studentResourceId: "student-" + process.pid,
      status: "ACTIVE", linkedAt: new Date(), linkedBy: "registrar-" + process.pid
    });
    await adminDb().collection("tenant_resource_registry").insertMany([
      { _id: "student-resource-" + process.pid, tenantId, resourceType: "student", resourceId: "student-" + process.pid,
        displayName: "Student Test", status: "active", createdBy: "registrar-" + process.pid, createdAt: new Date(), updatedAt: new Date() },
      { _id: "enrollment-resource-" + process.pid, tenantId, resourceType: "enrollment", resourceId: "enrollment-" + process.pid,
        displayName: "CS101-T1", parentResourceType: "course_offering", parentResourceId: "offering-" + process.pid,
        studentResourceId: "student-" + process.pid, status: "active", createdBy: "registrar-" + process.pid,
        createdAt: new Date(), updatedAt: new Date() }
    ]);
    await adminDb().collection("tenant_registry").insertOne({
      _id: "tenant-registry-" + process.pid, slug: tenantId, status: "active"
    });
    await adminDb().collection("academic_courses").insertOne({
      _id: "course-" + process.pid, tenantId, code: "CS101",
      title: "Computing", credits: 3, status: "active", updatedAt: new Date()
    });
    await adminDb().collection("academic_course_offerings").insertOne({
      _id: "offering-" + process.pid, tenantId, code: "CS101-T1", title: "Computing — Term One",
      courseId: "course-" + process.pid, academicTermId: "calendar-" + process.pid + ":T1",
      organizationId: "department-" + process.pid, status: "active", maxEnrollment: 80, updatedAt: new Date()
    });
    await adminDb().collection("learning_assignments").insertOne({
      _id: "assignment-" + process.pid, tenantId, courseOfferingId: "offering-" + process.pid,
      title: "Arrays and Algorithms", instructions: "Solve the supplied problems.",
      status: "published", createdBy: subjectId, createdAt: new Date(), updatedAt: new Date()
    });
    await adminDb().collection("admissions_intakes").insertOne({
      _id: "intake-" + process.pid, tenantId, programId: "program-" + process.pid,
      code: "2027-UG", name: "2027 Undergraduate Intake",
      opensAt: new Date("2026-12-01T00:00:00.000Z"), closesAt: new Date("2027-03-01T00:00:00.000Z"),
      minimumQualificationScore: 50, acceptedQualificationCodes: ["UACE", "IB"], status: "open",
      createdAt: new Date(), updatedAt: new Date()
    });
    await adminDb().collection("academic_grade_assessments").insertOne({
      _id: "assessment-" + process.pid, tenantId, courseOfferingId: "offering-" + process.pid,
      name: "Final Examination", maxScore: 100, weightPercentage: 60, status: "published",
      createdAt: new Date(), updatedAt: new Date()
    });
    await adminDb().collection("academic_organizations").insertOne({
      _id: "organization-" + process.pid, tenantId, code: "CAMP", name: "Main Campus",
      type: "campus", parentId: null, ancestorIds: [], depth: 0, status: "active", updatedAt: new Date()
    });
    await adminDb().collection("academic_curricula").insertOne({
      _id: "curriculum-" + process.pid, tenantId, programId: "program-" + process.pid,
      version: 1, title: "Bachelor of Computing", effectiveFrom: "2026-01-01",
      requirements: [{ courseId: "CS101", requirementType: "required", credits: 3 }],
      status: "published", createdBy: subjectId, updatedBy: subjectId,
      createdAt: new Date(), updatedAt: new Date()
    });
    await adminDb().collection("academic_calendars").insertOne({
      _id: "calendar-" + process.pid, tenantId, academicYearCode: "2026",
      name: "Academic Year 2026", timezone: "Africa/Kampala",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T23:59:59.000Z"), status: "published", terms: []
    });
    await adminDb().collection("learning_submissions").insertOne({
      _id: "learning-submission-" + process.pid, tenantId,
      assignmentId: "assignment-" + process.pid, courseOfferingId: "offering-" + process.pid,
      studentResourceId: "student-" + process.pid, studentSubjectId: subjectId,
      responseText: "My own response", status: "submitted", attempt: 1,
      createdAt: new Date(), updatedAt: new Date()
    });
    await adminDb().collection("agent_memory_preferences").insertOne({
      _id: "memory-pref-" + process.pid, tenantId, ownerId: subjectId,
      enabled: true, updatedAt: new Date()
    });
    await adminDb().collection("agent_memories").insertOne({
      _id: "memory-" + process.pid, tenantId, ownerId: subjectId,
      content: "Prefers concise explanations.", category: "preference",
      createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000)
    });
    await adminDb().collection("agent_approvals").insertOne({
      _id: "approval-" + process.pid, tenantId, conversationId: "conversation-" + process.pid,
      requesterId: subjectId, toolId: "academic.course.write", summary: "Update course",
      payloadDigest: "a".repeat(64), actionPayload: { title: "Updated" }, status: "APPROVED",
      createdAt: new Date(), updatedAt: new Date(), expiresAt: new Date(Date.now() + 60000)
    });
    await adminDb().command({
      createUser: userName,
      pwd: password,
      roles: [{ role: roleName, db: databaseName }]
    });

    const workerUrl = new URL(adminUri);
    workerUrl.username = userName;
    workerUrl.password = password;
    workerUrl.pathname = "/" + databaseName;
    workerUrl.searchParams.set("authSource", databaseName);
    worker = new MongoClient(workerUrl.toString());
    await worker.connect();
    const workerDb = worker.db(databaseName);

    const conversation = await workerDb.collection("agent_conversations").findOne({ _id: "conversation-" + process.pid });
    assert.equal(conversation.ownerId, "user-a");
    await workerDb.collection("agent_conversations").updateOne(
      { _id: conversation._id },
      { $set: { status: "active" } }
    );
    await workerDb.collection("agent_messages").insertOne({
      _id: "assistant-" + process.pid, tenantId: "tenant-a", conversationId: conversation._id,
      ownerId: "user-a", role: "assistant", content: "hello back", status: "completed", createdAt: new Date()
    });
    assert.ok(await workerDb.collection("agent_messages").findOne({ _id: "assistant-" + process.pid }));

    await workerDb.collection("agent_usage_records").insertOne({
      _id: "usage-" + process.pid, tenantId, ownerId: subjectId,
      conversationId: "conversation-" + process.pid, messageId: "message-" + process.pid,
      round: 0, provider: "openai-compatible", model: "test-model",
      usageSource: "provider-reported", inputTokens: 120, outputTokens: 30, totalTokens: 150,
      createdAt: new Date()
    });
    await assert.rejects(
      workerDb.collection("agent_usage_records").findOne({ _id: "usage-" + process.pid }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_usage_records").updateOne({ _id: "usage-" + process.pid }, { $set: { totalTokens: 0 } }),
      error => error && error.code === 13
    );
    assert.ok(await workerDb.collection("tenant_memberships").findOne({ subjectId, tenantId }));
    assert.ok(await workerDb.collection("tenant_registry").findOne({ slug: tenantId }));
    assert.ok(await workerDb.collection("tenant_student_identity_links").findOne({ tenantId, subjectId, status: "ACTIVE" }));
    assert.ok(await workerDb.collection("tenant_resource_registry").findOne({ tenantId, resourceType: "enrollment", studentResourceId: "student-" + process.pid }));
    await assert.rejects(
      workerDb.collection("tenant_resource_registry").updateOne({ resourceId: "enrollment-" + process.pid }, { $set: { status: "archived" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("tenant_student_identity_links").updateOne({ subjectId }, { $set: { status: "REVOKED" } }),
      error => error && error.code === 13
    );
    assert.ok(await workerDb.collection("academic_courses").findOne({ tenantId, code: "CS101" }));
    assert.ok(await workerDb.collection("academic_curricula").findOne({ tenantId, programId: "program-" + process.pid }));
    await assert.rejects(
      workerDb.collection("academic_curricula").updateOne({ _id: "curriculum-" + process.pid }, { $set: { title: "tampered" } }),
      error => error && error.code === 13
    );
    assert.ok(await workerDb.collection("academic_calendars").findOne({ tenantId, academicYearCode: "2026" }));
    assert.ok(await workerDb.collection("academic_course_offerings").findOne({ tenantId, code: "CS101-T1" }));
    assert.ok(await workerDb.collection("academic_organizations").findOne({ tenantId, code: "CAMP" }));
    assert.ok(await workerDb.collection("academic_grade_assessments").findOne({ tenantId, courseOfferingId: "offering-" + process.pid }));
    assert.ok(await workerDb.collection("admissions_intakes").findOne({ tenantId, code: "2027-UG" }));
    assert.ok(await workerDb.collection("learning_assignments").findOne({ tenantId, courseOfferingId: "offering-" + process.pid }));
    assert.ok(await workerDb.collection("learning_submissions").findOne({ tenantId, studentResourceId: "student-" + process.pid }));
    await assert.rejects(
      workerDb.collection("learning_submissions").updateOne({ _id: "learning-submission-" + process.pid }, { $set: { responseText: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("learning_assignments").updateOne({ _id: "assignment-" + process.pid }, { $set: { title: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("admissions_intakes").updateOne({ _id: "intake-" + process.pid }, { $set: { status: "closed" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("academic_grade_assessments").updateOne({ _id: "assessment-" + process.pid }, { $set: { name: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("academic_organizations").updateOne({ _id: "organization-" + process.pid }, { $set: { name: "tampered" } }),
      error => error && error.code === 13
    );
    assert.equal((await workerDb.collection("agent_memory_preferences").findOne({ tenantId, ownerId: subjectId })).enabled, true);
    assert.equal((await workerDb.collection("agent_memories").findOne({ tenantId, ownerId: subjectId })).content, "Prefers concise explanations.");
    await assert.rejects(
      workerDb.collection("agent_memories").updateOne({ _id: "memory-" + process.pid }, { $set: { content: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_memory_preferences").updateOne({ _id: "memory-pref-" + process.pid }, { $set: { enabled: false } }),
      error => error && error.code === 13
    );
    assert.ok(await workerDb.collection("agent_approvals").findOne({ _id: "approval-" + process.pid }));
    await workerDb.collection("agent_approval_consumptions").insertOne({
      _id: "approval-" + process.pid, tenantId, toolId: "academic.course.write",
      payloadDigest: "a".repeat(64), consumedAt: new Date(), consumedBy: "agent-worker"
    });
    await assert.rejects(
      workerDb.collection("agent_approval_consumptions").findOne({ _id: "approval-" + process.pid }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_approvals").updateOne(
        { _id: "approval-" + process.pid }, { $set: { actionPayload: { title: "tampered" } } }
      ),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_approvals").insertOne({ _id: "unauthorized-" + process.pid }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_approvals").deleteOne({ _id: "approval-" + process.pid }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("academic_courses").updateOne({ _id: "course-" + process.pid }, { $set: { title: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("academic_course_offerings").updateOne({ _id: "offering-" + process.pid }, { $set: { title: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("academic_calendars").updateOne({ _id: "calendar-" + process.pid }, { $set: { name: "tampered" } }),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("tenant_memberships").updateOne({ subjectId: "user-a" }, { $set: { permissions: ["*"] } }),
      error => error && error.code === 13
    );

    await assert.rejects(
      workerDb.collection("platform_audit_events").findOne({}),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("outbox_events").findOne({}),
      error => error && error.code === 13
    );
    await assert.rejects(
      workerDb.collection("agent_messages").deleteOne({ _id: "assistant-" + process.pid }),
      error => error && error.code === 13
    );
  } finally {
    if (worker) await worker.close();
    if (admin) {
      if (adminConnected) {
        await adminDb().command({ dropUser: userName }).catch(() => undefined);
        await adminDb().command({ dropRole: roleName }).catch(() => undefined);
        for (const name of ["agent_conversations", "agent_messages", "agent_usage_records", "agent_approvals", "agent_approval_consumptions", "platform_audit_events", "outbox_events"]) {
          await adminDb().collection(name).deleteMany({ _id: { $in: [
            "conversation-" + process.pid,
            "message-" + process.pid,
            "usage-" + process.pid,
            "assistant-" + process.pid,
            "approval-" + process.pid
          ] } }).catch(() => undefined);
        }
      }
      if (adminConnected) {
        await adminDb().collection("tenant_memberships").deleteMany({ subjectId }).catch(() => undefined);
        await adminDb().collection("tenant_registry").deleteMany({ slug: tenantId }).catch(() => undefined);
        await adminDb().collection("tenant_student_identity_links").deleteMany({ subjectId }).catch(() => undefined);
        await adminDb().collection("tenant_resource_registry").deleteMany({ _id: { $in: ["student-resource-" + process.pid, "enrollment-resource-" + process.pid] } }).catch(() => undefined);
        await adminDb().collection("academic_courses").deleteMany({ _id: "course-" + process.pid }).catch(() => undefined);
        await adminDb().collection("academic_curricula").deleteMany({ _id: "curriculum-" + process.pid }).catch(() => undefined);
        await adminDb().collection("academic_calendars").deleteMany({ _id: "calendar-" + process.pid }).catch(() => undefined);
        await adminDb().collection("academic_course_offerings").deleteMany({ _id: "offering-" + process.pid }).catch(() => undefined);
        await adminDb().collection("academic_organizations").deleteMany({ _id: "organization-" + process.pid }).catch(() => undefined);
        await adminDb().collection("academic_grade_assessments").deleteMany({ _id: "assessment-" + process.pid }).catch(() => undefined);
        await adminDb().collection("admissions_intakes").deleteMany({ _id: "intake-" + process.pid }).catch(() => undefined);
        await adminDb().collection("learning_assignments").deleteMany({ _id: "assignment-" + process.pid }).catch(() => undefined);
        await adminDb().collection("learning_submissions").deleteMany({ _id: "learning-submission-" + process.pid }).catch(() => undefined);
        await adminDb().collection("agent_memory_preferences").deleteMany({ ownerId: subjectId }).catch(() => undefined);
        await adminDb().collection("agent_memories").deleteMany({ ownerId: subjectId }).catch(() => undefined);
      }
      await admin.close();
    }
  }
});

const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");
const { outboxEventsMigration } = require("../dist/database/migrations/0002-transactional-outbox");
const { hardenOutboxValidatorMigration } = require("../dist/database/migrations/0005-outbox-validator");
const { tenantMembershipsMigration } = require("../dist/database/migrations/0006-tenant-memberships");
const { institutionalResourceRegistryMigration } = require("../dist/database/migrations/0020-institutional-resource-registry");
const { studentIdentityLinksMigration } = require("../dist/database/migrations/0037-tenant-student-identity-links");
const { studentIdentityLinkGeneratedIdMigration } = require("../dist/database/migrations/0038-student-identity-link-generated-id");
const { tenantActivityEventsMigration } = require("../dist/database/migrations/0039-tenant-activity-events");
const { tenantStudentProfilesMigration } = require("../dist/database/migrations/0053-tenant-student-profiles");

test("student profile HTTP API enforces tenant, membership, permissions and transactional outbox", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previous = { uri: process.env.MONGODB_URI, database: process.env.MONGODB_DATABASE };
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = "ulms_student_profile_http_" + process.pid + "_" + Date.now();
  let app;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async credential => {
          const identities = {
            "profile-registrar": {
              subjectId: "registrar-a",
              permissions: ["people.student.profile.read", "people.student.profile.manage"]
            },
            "profile-student": {
              subjectId: "student-user-a",
              permissions: ["people.student.profile.self.read", "people.student.profile.self.manage"]
            },
            "profile-reader-denied": { subjectId: "reader-a", permissions: [] },
            "profile-other-tenant": {
              subjectId: "student-user-b",
              tenantIds: ["tenant-b"],
              permissions: ["people.student.profile.read"]
            }
          };
          const identity = identities[credential];
          if (!identity) return null;
          return {
            subjectId: identity.subjectId,
            tenantIds: identity.tenantIds ?? ["tenant-a"],
            roles: [],
            permissions: identity.permissions
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const mongo = app.get(MongoService, { strict: false });
    await outboxEventsMigration.up(mongo.db);
    await hardenOutboxValidatorMigration.up(mongo.db);
    await tenantMembershipsMigration.up(mongo.db);
    await institutionalResourceRegistryMigration.up(mongo.db);
    await studentIdentityLinksMigration.up(mongo.db);
    await studentIdentityLinkGeneratedIdMigration.up(mongo.db);
    await tenantActivityEventsMigration.up(mongo.db);
    await tenantStudentProfilesMigration.up(mongo.db);

    const now = new Date();
    await mongo.db.collection("tenant_memberships").insertOne({
      tenantId: "tenant-a",
      subjectId: "student-user-a",
      status: "active",
      roles: ["STUDENT"],
      permissions: ["people.student.profile.self.read"],
      createdAt: now,
      updatedAt: now
    });
    await mongo.db.collection("tenant_resource_registry").insertOne({
      _id: "student-1",
      tenantId: "tenant-a",
      resourceType: "student",
      resourceId: "student-1",
      displayName: "Ada Lovelace",
      status: "active",
      createdBy: "registrar-a",
      createdAt: now,
      updatedAt: now
    });
    await mongo.db.collection("tenant_student_identity_links").insertOne({
      tenantId: "tenant-a",
      subjectId: "student-user-a",
      studentResourceId: "student-1",
      status: "ACTIVE",
      linkedAt: now,
      linkedBy: "registrar-a"
    });

    const inject = (method, url, credential, payload, tenantId = "tenant-a") =>
      app.getHttpAdapter().getInstance().inject({
        method, url,
        headers: { authorization: "Bearer " + credential, "x-tenant-id": tenantId },
        ...(payload ? { payload } : {})
      });

    const denied = await inject("GET", "/people/students/student-1/profile", "profile-reader-denied");
    assert.equal(denied.statusCode, 403);

    const created = await inject("PUT", "/people/students/student-1/profile", "profile-registrar", {
      legalGivenName: "Ada",
      legalFamilyName: "Lovelace",
      preferredName: "Ada",
      email: "ada@example.edu",
      phone: "+31 20 123 4567",
      dateOfBirth: "1815-12-10",
      requestId: "profile-http-create-1",
      expectedVersion: 0
    });
    assert.equal(created.statusCode, 200);
    assert.equal(created.json().tenantId, "tenant-a");
    assert.equal(created.json().studentId, "student-1");
    assert.equal(created.json().version, 1);

    const self = await inject("GET", "/people/students/me/profile", "profile-student");
    assert.equal(self.statusCode, 200);
    assert.equal(self.json().legalGivenName, "Ada");
    assert.equal(self.json().tenantId, "tenant-a");

    const selfUpdated = await inject("PUT", "/people/students/me/profile", "profile-student", {
      legalGivenName: "Ada",
      legalFamilyName: "Lovelace",
      preferredName: "Countess",
      requestId: "profile-http-self-update-2",
      expectedVersion: 1
    });
    assert.equal(selfUpdated.statusCode, 200);
    assert.equal(selfUpdated.json().version, 2);
    assert.equal(selfUpdated.json().preferredName, "Countess");

    const wrongTenant = await inject("GET", "/people/students/student-1/profile", "profile-other-tenant", null, "tenant-b");
    assert.equal(wrongTenant.statusCode, 404);

    const updated = await inject("PUT", "/people/students/student-1/profile", "profile-registrar", {
      legalGivenName: "Augusta",
      legalFamilyName: "Lovelace",
      requestId: "profile-http-update-3",
      expectedVersion: 2
    });
    assert.equal(updated.statusCode, 200);
    assert.equal(updated.json().version, 3);

    const events = await mongo.db.collection("outbox_events").find({
      aggregateType: "student-profile",
      aggregateId: created.json().id
    }).toArray();
    assert.deepEqual(events.map(event => event.eventType).sort(), [
      "people.student.profile.created",
      "people.student.profile.updated",
      "people.student.profile.updated"
    ].sort());
    assert.ok(events.every(event => event.tenantId === "tenant-a" && event.status === "pending"));
  } finally {
    if (app) {
      const mongo = app.get(MongoService, { strict: false });
      if (mongo?.isConnected) await mongo.db.dropDatabase();
      await app.close();
    }
    if (previous.uri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous.uri;
    if (previous.database === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previous.database;
  }
});

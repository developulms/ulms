const test = require("node:test");
const assert = require("node:assert/strict");
const { Test } = require("@nestjs/testing");
const { FastifyAdapter } = require("@nestjs/platform-fastify");
const { AppModule } = require("../dist/app.module");
const { MongoService } = require("../dist/database/mongo.service");
const { TRUSTED_CREDENTIAL_RESOLVER } = require("../dist/authentication/credential-resolver");

const tenantIds = ["university-a", "university-b"];
const permissions = [
  "academic.calendar.create",
  "academic.calendar.read",
  "academic.calendar.publish",
  "academic.calendar.update",
  "academic.calendar.archive",
  "academic.calendar.reopen",
  "academic.calendar.term.activate",
  "academic.calendar.term.complete",
  "academic.organization.create",
  "academic.organization.read",
  "academic.organization.update",
  "academic.organization.archive",
  "academic.organization.restore",
  "academic.organization.reparent",
  "academic.resource.read",
  "academic.resource.create",
  "academic.course.read",
  "academic.course.create",
  "academic.course.update",
  "academic.course.activate",
  "academic.course.archive",
  "academic.curriculum.read",
  "academic.curriculum.create",
  "academic.curriculum.update",
  "academic.curriculum.publish",
  "academic.curriculum.retire",
  "academic.course-offering.create",
  "academic.course-offering.activate",
  "academic.course-offering.close",
  "academic.resource.archive"
];

function headers(tenantId) {
  return {
    authorization: "Bearer academic-tenant-integration-user",
    ...(tenantId === undefined ? {} : { "x-tenant-id": tenantId })
  };
}

function calendarPayload(code, tenantId) {
  return {
    academicYearCode: code,
    name: "Academic Year 2026",
    timezone: "Africa/Kampala",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2026-12-31T23:59:59.999Z",
    terms: [{
      code: "SEM1",
      name: "Semester One",
      startDate: "2026-01-15T00:00:00.000Z",
      endDate: "2026-06-15T23:59:59.999Z"
    }],
    // A hostile caller-supplied tenant value must never override request context.
    tenantId
  };
}

test("academic calendar and organization HTTP APIs enforce real tenant isolation on MongoDB replica set", {
  skip: !process.env.MONGODB_REPLICA_SET_TEST_URI && "MongoDB replica-set test URI is not configured.",
  timeout: 90_000
}, async () => {
  const previousUri = process.env.MONGODB_URI;
  const previousDatabase = process.env.MONGODB_DATABASE;
  const databaseName = "ulms_academic_tenant_" + process.pid + "_" + Date.now();
  process.env.MONGODB_URI = process.env.MONGODB_REPLICA_SET_TEST_URI;
  process.env.MONGODB_DATABASE = databaseName;

  let app;
  let mongo;
  try {
    const testingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TRUSTED_CREDENTIAL_RESOLVER)
      .useValue({
        isConfigured: () => true,
        resolve: async (credential, tenantHint) => {
          if (credential !== "academic-tenant-integration-user") return null;
          const activeTenantId = tenantIds.includes(tenantHint) ? tenantHint : undefined;
          return {
            subjectId: "academic-tenant-integration-subject",
            tenantIds,
            ...(activeTenantId ? { activeTenantId } : {}),
            roles: ["institution-admin"],
            permissions,
            mfaVerified: true
          };
        }
      })
      .compile();

    app = testingModule.createNestApplication(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    mongo = app.get(MongoService, { strict: false });

    const inject = (method, url, tenantId, payload) =>
      app.getHttpAdapter().getInstance().inject({
        method,
        url,
        headers: headers(tenantId),
        ...(payload === undefined ? {} : { payload })
      });

    const calendarAResponse = await inject(
      "POST", "/academic/calendars", "university-a",
      calendarPayload("AY-2026", "university-b")
    );
    assert.equal(calendarAResponse.statusCode, 201);
    const calendarA = calendarAResponse.json();
    assert.equal(calendarA.tenantId, "university-a");

    const calendarBResponse = await inject(
      "POST", "/academic/calendars", "university-b",
      calendarPayload("AY-2026", "university-a")
    );
    assert.equal(calendarBResponse.statusCode, 201);
    const calendarB = calendarBResponse.json();
    assert.equal(calendarB.tenantId, "university-b");

    const calendarListA = await inject("GET", "/academic/calendars", "university-a");
    const calendarListB = await inject("GET", "/academic/calendars", "university-b");
    assert.equal(calendarListA.statusCode, 200);
    assert.equal(calendarListB.statusCode, 200);
    assert.deepEqual(calendarListA.json().map((item) => item._id), [calendarA._id]);
    assert.deepEqual(calendarListB.json().map((item) => item._id), [calendarB._id]);

    const crossTenantCalendarRead = await inject(
      "GET", "/academic/calendars/" + calendarB._id, "university-a"
    );
    assert.equal(crossTenantCalendarRead.statusCode, 404);


    const crossTenantCalendarHistory = await inject("GET", "/academic/calendars/" + calendarB._id + "/revisions", "university-a");
    assert.equal(crossTenantCalendarHistory.statusCode, 404);
    const ownCalendarHistory = await inject("GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=10", "university-a");
    assert.equal(ownCalendarHistory.statusCode, 200);
    assert.deepEqual(ownCalendarHistory.json().map((revision) => revision.action), ["created"]);

    const crossTenantCalendarPublish = await inject(
      "POST", "/academic/calendars/" + calendarB._id + "/publish", "university-a"
    );
    assert.equal(crossTenantCalendarPublish.statusCode, 404);

    const crossTenantCalendarTermsUpdate = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id + "/terms", "university-a", {
        terms: [{
          code: "SEM1",
          name: "Unauthorized Cross-Tenant Term",
          startDate: "2026-01-15T00:00:00.000Z",
          endDate: "2026-06-15T23:59:59.999Z"
        }],
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantCalendarTermsUpdate.statusCode, 404);

    const crossTenantCalendarMetadataUpdate = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id, "university-a", {
        academicYearCode: "AY_2026_27",
        name: "Unauthorized Cross-Tenant Calendar",
        timezone: "Africa/Kampala",
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-12-31T23:59:59.999Z",
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantCalendarMetadataUpdate.statusCode, 404);

    const updateOwnCalendarTerms = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/terms", "university-a", {
        terms: [{
          code: "SEM1",
          name: "Semester One Revised",
          startDate: "2026-01-15T00:00:00.000Z",
          endDate: "2026-06-15T23:59:59.999Z"
        }],
        expectedUpdatedAt: calendarA.updatedAt
      }
    );
    assert.equal(updateOwnCalendarTerms.statusCode, 200);
    assert.equal(updateOwnCalendarTerms.json().terms[0].name, "Semester One Revised");
    const updatedCalendarA = updateOwnCalendarTerms.json();
    assert.notEqual(updatedCalendarA.updatedAt, calendarA.updatedAt);

    const staleCalendarTermsUpdate = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/terms", "university-a", {
        terms: [{
          code: "SEM1",
          name: "Stale Semester Name",
          startDate: "2026-01-15T00:00:00.000Z",
          endDate: "2026-06-15T23:59:59.999Z"
        }],
        expectedUpdatedAt: calendarA.updatedAt
      }
    );
    assert.equal(staleCalendarTermsUpdate.statusCode, 409);

    const updateOwnCalendarMetadata = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id, "university-a", {
        academicYearCode: "AY_2026_27",
        name: "Academic Year 2026 Revised",
        timezone: "Europe/Amsterdam",
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-12-31T23:59:59.999Z",
        expectedUpdatedAt: updatedCalendarA.updatedAt
      }
    );
    assert.equal(updateOwnCalendarMetadata.statusCode, 200);
    assert.equal(updateOwnCalendarMetadata.json().name, "Academic Year 2026 Revised");
    const updatedMetadataCalendar = updateOwnCalendarMetadata.json();
    assert.notEqual(updatedMetadataCalendar.updatedAt, updatedCalendarA.updatedAt);

    const staleCalendarMetadataUpdate = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id, "university-a", {
        academicYearCode: "AY_2026_27",
        name: "Stale Calendar Name",
        timezone: "Europe/Amsterdam",
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-12-31T23:59:59.999Z",
        expectedUpdatedAt: updatedCalendarA.updatedAt
      }
    );
    assert.equal(staleCalendarMetadataUpdate.statusCode, 409);

    const publishOwnCalendar = await inject(
      "POST", "/academic/calendars/" + calendarA._id + "/publish", "university-a"
    );
    assert.equal(publishOwnCalendar.statusCode, 201);
    assert.equal(publishOwnCalendar.json().status, "published");
    const publishedCalendarA = publishOwnCalendar.json();

    const crossTenantCalendarArchive = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id + "/archive", "university-a", {
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantCalendarArchive.statusCode, 404);

    const crossTenantCalendarReopen = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id + "/reopen", "university-a", {
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantCalendarReopen.statusCode, 404);

    const crossTenantTermActivation = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id + "/terms/SEM1/activate", "university-a", {
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantTermActivation.statusCode, 404);

    const crossTenantTermCompletion = await inject(
      "PATCH", "/academic/calendars/" + calendarB._id + "/terms/SEM1/complete", "university-a", {
        expectedUpdatedAt: calendarB.updatedAt
      }
    );
    assert.equal(crossTenantTermCompletion.statusCode, 404);

    const activateOwnTerm = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/terms/SEM1/activate", "university-a", {
        expectedUpdatedAt: publishedCalendarA.updatedAt
      }
    );
    assert.equal(activateOwnTerm.statusCode, 200);
    assert.equal(activateOwnTerm.json().terms[0].status, "active");
    const activatedCalendarA = activateOwnTerm.json();

    const archiveWithActiveTerm = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/archive", "university-a", {
        expectedUpdatedAt: activatedCalendarA.updatedAt
      }
    );
    assert.equal(archiveWithActiveTerm.statusCode, 409);

    const completeOwnTerm = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/terms/SEM1/complete", "university-a", {
        expectedUpdatedAt: activatedCalendarA.updatedAt
      }
    );
    assert.equal(completeOwnTerm.statusCode, 200);
    assert.equal(completeOwnTerm.json().terms[0].status, "completed");
    const completedCalendarA = completeOwnTerm.json();

    const archiveOwnCalendar = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/archive", "university-a", {
        expectedUpdatedAt: completedCalendarA.updatedAt
      }
    );
    assert.equal(archiveOwnCalendar.statusCode, 200);
    assert.equal(archiveOwnCalendar.json().status, "archived");
    const archivedCalendarA = archiveOwnCalendar.json();

    const staleCalendarReopen = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/reopen", "university-a", {
        expectedUpdatedAt: publishedCalendarA.updatedAt
      }
    );
    assert.equal(staleCalendarReopen.statusCode, 409);

    const reopenOwnCalendar = await inject(
      "PATCH", "/academic/calendars/" + calendarA._id + "/reopen", "university-a", {
        expectedUpdatedAt: archivedCalendarA.updatedAt
      }
    );
    assert.equal(reopenOwnCalendar.statusCode, 200);
    assert.equal(reopenOwnCalendar.json().status, "published");

    const fullCalendarHistory = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=20", "university-a"
    );
    assert.equal(fullCalendarHistory.statusCode, 200);
    assert.deepEqual(fullCalendarHistory.json().map((revision) => revision.action), [
      "reopened", "archived", "term-completed", "term-activated", "published",
      "metadata-updated", "terms-updated", "created"
    ]);
    assert.deepEqual(fullCalendarHistory.json().map((revision) => revision.snapshot.status), [
      "published", "archived", "published", "published", "published", "draft", "draft", "draft"
    ]);

    const firstHistoryPage = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=3", "university-a"
    );
    assert.equal(firstHistoryPage.statusCode, 200);
    assert.equal(firstHistoryPage.json().length, 3);
    const firstPageCursor = firstHistoryPage.json()[2].calendarUpdatedAt;
    const secondHistoryPage = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=3&before=" + encodeURIComponent(firstPageCursor), "university-a"
    );
    assert.equal(secondHistoryPage.statusCode, 200);
    assert.equal(secondHistoryPage.json().length, 3);
    assert.ok(secondHistoryPage.json().every((revision) => new Date(revision.calendarUpdatedAt) < new Date(firstPageCursor)));
    const secondPageCursor = secondHistoryPage.json()[2].calendarUpdatedAt;
    const thirdHistoryPage = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=3&before=" + encodeURIComponent(secondPageCursor), "university-a"
    );
    assert.equal(thirdHistoryPage.statusCode, 200);
    assert.equal(thirdHistoryPage.json().length, 2);
    const pagedRevisionIds = [
      ...firstHistoryPage.json(), ...secondHistoryPage.json(), ...thirdHistoryPage.json()
    ].map((revision) => revision._id);
    assert.equal(new Set(pagedRevisionIds).size, 8);
    assert.deepEqual(pagedRevisionIds, fullCalendarHistory.json().map((revision) => revision._id));

    const invalidHistoryLimit = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?limit=0", "university-a"
    );
    assert.equal(invalidHistoryLimit.statusCode, 400);
    const invalidHistoryCursor = await inject(
      "GET", "/academic/calendars/" + calendarA._id + "/revisions?before=not-a-date", "university-a"
    );
    assert.equal(invalidHistoryCursor.statusCode, 400);

    const campusAResponse = await inject("POST", "/academic/organizations", "university-a", {
      code: "MAIN",
      name: "Main Campus",
      type: "campus",
      tenantId: "university-b"
    });
    assert.equal(campusAResponse.statusCode, 201);
    const campusA = campusAResponse.json();
    assert.equal(campusA.tenantId, "university-a");

    const campusBResponse = await inject("POST", "/academic/organizations", "university-b", {
      code: "MAIN",
      name: "Main Campus",
      type: "campus"
    });
    assert.equal(campusBResponse.statusCode, 201);
    const campusB = campusBResponse.json();
    assert.equal(campusB.tenantId, "university-b");

    const organizationsA = await inject("GET", "/academic/organizations", "university-a");
    const organizationsB = await inject("GET", "/academic/organizations", "university-b");
    assert.equal(organizationsA.statusCode, 200);
    assert.equal(organizationsB.statusCode, 200);
    assert.deepEqual(organizationsA.json().map((item) => item._id), [campusA._id]);
    assert.deepEqual(organizationsB.json().map((item) => item._id), [campusB._id]);

    const crossTenantOrganizationRead = await inject(
      "GET", "/academic/organizations/" + campusB._id, "university-a"
    );
    assert.equal(crossTenantOrganizationRead.statusCode, 404);

    const crossTenantOrganizationUpdate = await inject(
      "PATCH", "/academic/organizations/" + campusB._id, "university-a", {
        name: "Unauthorized Cross-Tenant Name",
        expectedUpdatedAt: campusB.updatedAt
      }
    );
    assert.equal(crossTenantOrganizationUpdate.statusCode, 404);

    const updateOwnOrganization = await inject(
      "PATCH", "/academic/organizations/" + campusA._id, "university-a", {
        name: "Main and Innovation Campus",
        expectedUpdatedAt: campusA.updatedAt
      }
    );
    assert.equal(updateOwnOrganization.statusCode, 200);
    assert.equal(updateOwnOrganization.json().name, "Main and Innovation Campus");
    const updatedCampus = updateOwnOrganization.json();

    const staleOrganizationUpdate = await inject(
      "PATCH", "/academic/organizations/" + campusA._id, "university-a", {
        name: "Stale Campus Name",
        expectedUpdatedAt: campusA.updatedAt
      }
    );
    assert.equal(staleOrganizationUpdate.statusCode, 409);

    const crossTenantParent = await inject("POST", "/academic/organizations", "university-a", {
      code: "SCI",
      name: "Faculty of Science",
      type: "faculty",
      parentId: campusB._id
    });
    assert.equal(crossTenantParent.statusCode, 404);

    const sameTenantParent = await inject("POST", "/academic/organizations", "university-a", {
      code: "SCI",
      name: "Faculty of Science",
      type: "faculty",
      parentId: campusA._id
    });
    assert.equal(sameTenantParent.statusCode, 201);
    assert.equal(sameTenantParent.json().tenantId, "university-a");
    const facultyA = sameTenantParent.json();
    const campusAfterChildCreateResponse = await inject(
      "GET", "/academic/organizations/" + campusA._id, "university-a"
    );
    assert.equal(campusAfterChildCreateResponse.statusCode, 200);
    const campusWithChild = campusAfterChildCreateResponse.json();
    assert.notEqual(campusWithChild.updatedAt, updatedCampus.updatedAt);

    const crossTenantOrganizationArchive = await inject(
      "PATCH", "/academic/organizations/" + campusB._id + "/archive", "university-a", {
        expectedUpdatedAt: campusB.updatedAt
      }
    );
    assert.equal(crossTenantOrganizationArchive.statusCode, 404);

    const crossTenantOrganizationRestore = await inject(
      "PATCH", "/academic/organizations/" + campusB._id + "/restore", "university-a", {
        expectedUpdatedAt: campusB.updatedAt
      }
    );
    assert.equal(crossTenantOrganizationRestore.statusCode, 404);

    const parentArchiveBlocked = await inject(
      "PATCH", "/academic/organizations/" + campusA._id + "/archive", "university-a", {
        expectedUpdatedAt: campusWithChild.updatedAt
      }
    );
    assert.equal(parentArchiveBlocked.statusCode, 409);

    const archiveFaculty = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/archive", "university-a", {
        expectedUpdatedAt: facultyA.updatedAt
      }
    );
    assert.equal(archiveFaculty.statusCode, 200);
    assert.equal(archiveFaculty.json().status, "archived");
    const archivedFacultyUnderActiveCampus = await inject(
      "GET", "/academic/organizations?parentId=" + encodeURIComponent(campusA._id) + "&status=archived", "university-a"
    );
    assert.equal(archivedFacultyUnderActiveCampus.statusCode, 200);
    assert.deepEqual(archivedFacultyUnderActiveCampus.json().map((item) => item._id), [facultyA._id]);

    const archiveCampus = await inject(
      "PATCH", "/academic/organizations/" + campusA._id + "/archive", "university-a", {
        expectedUpdatedAt: campusWithChild.updatedAt
      }
    );
    assert.equal(archiveCampus.statusCode, 200);
    assert.equal(archiveCampus.json().status, "archived");

    const archivedRootList = await inject("GET", "/academic/organizations", "university-a");
    assert.equal(archivedRootList.statusCode, 200);
    assert.deepEqual(archivedRootList.json(), []);

    const archivedRoots = await inject("GET", "/academic/organizations?status=archived", "university-a");
    assert.equal(archivedRoots.statusCode, 200);
    assert.deepEqual(archivedRoots.json().map((item) => item._id), [campusA._id]);
    const archivedChildren = await inject(
      "GET", "/academic/organizations?parentId=" + encodeURIComponent(campusA._id) + "&status=archived", "university-a"
    );
    assert.equal(archivedChildren.statusCode, 200);
    assert.deepEqual(archivedChildren.json().map((item) => item._id), [facultyA._id]);
    const invalidOrganizationStatus = await inject(
      "GET", "/academic/organizations?status=deleted", "university-a"
    );
    assert.equal(invalidOrganizationStatus.statusCode, 400);

    const restoreChildBeforeParent = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/restore", "university-a", {
        expectedUpdatedAt: archiveFaculty.json().updatedAt
      }
    );
    assert.equal(restoreChildBeforeParent.statusCode, 409);

    const restoreCampus = await inject(
      "PATCH", "/academic/organizations/" + campusA._id + "/restore", "university-a", {
        expectedUpdatedAt: archiveCampus.json().updatedAt
      }
    );
    assert.equal(restoreCampus.statusCode, 200);
    assert.equal(restoreCampus.json().status, "active");

    const restoreFaculty = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/restore", "university-a", {
        expectedUpdatedAt: archiveFaculty.json().updatedAt
      }
    );
    assert.equal(restoreFaculty.statusCode, 200);
    assert.equal(restoreFaculty.json().status, "active");

    const departmentResponse = await inject("POST", "/academic/organizations", "university-a", {
      code: "CS",
      name: "Computer Science",
      type: "department",
      parentId: facultyA._id
    });
    assert.equal(departmentResponse.statusCode, 201);
    const departmentA = departmentResponse.json();

    const facultyBeforeMoveResponse = await inject(
      "GET", "/academic/organizations/" + facultyA._id, "university-a"
    );
    assert.equal(facultyBeforeMoveResponse.statusCode, 200);
    const facultyBeforeMove = facultyBeforeMoveResponse.json();

    const campusCResponse = await inject("POST", "/academic/organizations", "university-a", {
      code: "WEST",
      name: "West Campus",
      type: "campus"
    });
    assert.equal(campusCResponse.statusCode, 201);
    const campusC = campusCResponse.json();

    const crossTenantReparent = await inject(
      "PATCH", "/academic/organizations/" + campusB._id + "/reparent", "university-a", {
        newParentId: null,
        expectedUpdatedAt: campusB.updatedAt
      }
    );
    assert.equal(crossTenantReparent.statusCode, 404);

    const crossTenantParentReparent = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/reparent", "university-a", {
        newParentId: campusB._id,
        expectedUpdatedAt: facultyBeforeMove.updatedAt
      }
    );
    assert.equal(crossTenantParentReparent.statusCode, 404);

    const invalidParentReparent = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/reparent", "university-a", {
        newParentId: departmentA._id,
        expectedUpdatedAt: facultyBeforeMove.updatedAt
      }
    );
    assert.equal(invalidParentReparent.statusCode, 409);

    const campusABeforeMoveResponse = await inject(
      "GET", "/academic/organizations/" + campusA._id, "university-a"
    );
    const campusCBeforeMoveResponse = await inject(
      "GET", "/academic/organizations/" + campusC._id, "university-a"
    );
    const campusABeforeMove = campusABeforeMoveResponse.json();
    const campusCBeforeMove = campusCBeforeMoveResponse.json();

    const reparentFaculty = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/reparent", "university-a", {
        newParentId: campusC._id,
        expectedUpdatedAt: facultyBeforeMove.updatedAt
      }
    );
    assert.equal(reparentFaculty.statusCode, 200);
    assert.equal(reparentFaculty.json().parentId, campusC._id);
    assert.deepEqual(reparentFaculty.json().ancestorIds, [campusC._id]);
    assert.equal(reparentFaculty.json().depth, 1);

    const archiveNewParentWithActiveChild = await inject(
      "PATCH", "/academic/organizations/" + campusC._id + "/archive", "university-a", {
        expectedUpdatedAt: (await inject("GET", "/academic/organizations/" + campusC._id, "university-a")).json().updatedAt
      }
    );
    assert.equal(archiveNewParentWithActiveChild.statusCode, 409);

    const movedDepartmentResponse = await inject(
      "GET", "/academic/organizations/" + departmentA._id, "university-a"
    );
    assert.equal(movedDepartmentResponse.statusCode, 200);
    assert.deepEqual(movedDepartmentResponse.json().ancestorIds, [campusC._id, facultyA._id]);
    assert.equal(movedDepartmentResponse.json().depth, 2);

    const oldCampusChildren = await inject(
      "GET", "/academic/organizations?parentId=" + encodeURIComponent(campusA._id), "university-a"
    );
    const newCampusChildren = await inject(
      "GET", "/academic/organizations?parentId=" + encodeURIComponent(campusC._id), "university-a"
    );
    assert.deepEqual(oldCampusChildren.json(), []);
    assert.deepEqual(newCampusChildren.json().map((item) => item._id), [facultyA._id]);

    const campusAAfterMove = (await inject(
      "GET", "/academic/organizations/" + campusA._id, "university-a"
    )).json();
    const campusCAfterMove = (await inject(
      "GET", "/academic/organizations/" + campusC._id, "university-a"
    )).json();
    assert.notEqual(campusAAfterMove.updatedAt, campusABeforeMove.updatedAt);
    assert.notEqual(campusCAfterMove.updatedAt, campusCBeforeMove.updatedAt);

    const staleReparent = await inject(
      "PATCH", "/academic/organizations/" + facultyA._id + "/reparent", "university-a", {
        newParentId: campusA._id,
        expectedUpdatedAt: facultyBeforeMove.updatedAt
      }
    );
    assert.equal(staleReparent.statusCode, 409);

    const restoredRoots = await inject("GET", "/academic/organizations", "university-a");
    assert.equal(restoredRoots.statusCode, 200);
    assert.deepEqual(restoredRoots.json().map((item) => item._id).sort(), [campusA._id, campusC._id].sort());
    const restoredChildren = await inject(
      "GET", "/academic/organizations?parentId=" + encodeURIComponent(campusA._id), "university-a"
    );
    assert.equal(restoredChildren.statusCode, 200);
    assert.deepEqual(restoredChildren.json(), []);

    const committedOutboxEvents = await mongo.db.collection("outbox_events").find({}).toArray();
    const outboxA = committedOutboxEvents.filter((event) => event.tenantId === "university-a");
    const outboxB = committedOutboxEvents.filter((event) => event.tenantId === "university-b");
    assert.equal(committedOutboxEvents.length, 20);
    assert.deepEqual(outboxA.map((event) => event.eventType).sort(), [
      "academic.calendar.created",
      "academic.calendar.terms.updated",
      "academic.calendar.updated",
      "academic.calendar.published",
      "academic.calendar.term.activated",
      "academic.calendar.term.completed",
      "academic.calendar.archived",
      "academic.calendar.reopened",
      "academic.organization.archived",
      "academic.organization.archived",
      "academic.organization.created",
      "academic.organization.created",
      "academic.organization.updated",
      "academic.organization.restored",
      "academic.organization.restored",
      "academic.organization.created",
      "academic.organization.created",
      "academic.organization.reparented"
    ].sort());
    assert.deepEqual(outboxB.map((event) => event.eventType).sort(), [
      "academic.calendar.created",
      "academic.organization.created"
    ].sort());
    assert.ok(committedOutboxEvents.every((event) =>
      event.tenantId === "university-a" || event.tenantId === "university-b"
    ));

    // Programme curriculum lifecycle uses real MongoDB replica-set transactions.
    const facultyResource = await inject("POST", "/academic/resources", "university-a", {
      resourceType: "faculty", resourceId: "FAC-CURR-A", displayName: "Faculty of Computing"
    });
    assert.equal(facultyResource.statusCode, 201);
    const programResource = await inject("POST", "/academic/resources", "university-a", {
      resourceType: "academic_program", resourceId: "BSC-COMPUTING",
      displayName: "Bachelor of Computing", parentResourceType: "faculty", parentResourceId: "FAC-CURR-A"
    });
    assert.equal(programResource.statusCode, 201);

    const courseResponse = await inject("POST", "/academic/courses", "university-a", {
      code: "CURR101", title: "Curriculum Foundations", credits: 3
    });
    assert.equal(courseResponse.statusCode, 201);
    const draftCourse = courseResponse.json();
    const activeCourseResponse = await inject("POST", "/academic/courses/" + draftCourse._id + "/activate",
      "university-a", { expectedUpdatedAt: draftCourse.updatedAt });
    assert.equal(activeCourseResponse.statusCode, 201);
    const activeCourse = activeCourseResponse.json();

    const curriculumPath = "/academic/programs/BSC-COMPUTING/curricula";
    const curriculumPayload = {
      title: "Bachelor of Computing 2027",
      description: "Approved programme structure.",
      effectiveFrom: "2027-09-01",
      effectiveTo: null,
      requirements: [{ courseId: activeCourse._id, requirementType: "required", credits: 3 }]
    };
    const createdCurriculum = await inject("POST", curriculumPath, "university-a", curriculumPayload);
    assert.equal(createdCurriculum.statusCode, 201);
    const curriculumOne = createdCurriculum.json();
    assert.equal(curriculumOne.version, 1);
    assert.equal(curriculumOne.status, "draft");
    assert.equal(curriculumOne.tenantId, undefined);
    assert.equal(curriculumOne.createdBy, undefined);

    const curriculumList = await inject("GET", curriculumPath, "university-a");
    assert.equal(curriculumList.statusCode, 200);
    assert.equal(curriculumList.json().items.length, 1);
    const crossTenantCurriculumRead = await inject("GET", curriculumPath, "university-b");
    assert.equal(crossTenantCurriculumRead.statusCode, 404);

    const updatedCurriculumResponse = await inject("PATCH", curriculumPath + "/" + curriculumOne._id,
      "university-a", { ...curriculumPayload, title: "Bachelor of Computing 2027 Revised", expectedUpdatedAt: curriculumOne.updatedAt });
    assert.equal(updatedCurriculumResponse.statusCode, 200);
    const updatedCurriculum = updatedCurriculumResponse.json();
    assert.equal(updatedCurriculum.title, "Bachelor of Computing 2027 Revised");
    const staleCurriculumUpdate = await inject("PATCH", curriculumPath + "/" + curriculumOne._id,
      "university-a", { ...curriculumPayload, expectedUpdatedAt: curriculumOne.updatedAt });
    assert.equal(staleCurriculumUpdate.statusCode, 409);

    const publishedCurriculumResponse = await inject("POST", curriculumPath + "/" + curriculumOne._id + "/publish",
      "university-a", { expectedUpdatedAt: updatedCurriculum.updatedAt });
    assert.equal(publishedCurriculumResponse.statusCode, 201);
    const publishedCurriculum = publishedCurriculumResponse.json();
    assert.equal(publishedCurriculum.status, "published");

    const immutableUpdate = await inject("PATCH", curriculumPath + "/" + curriculumOne._id,
      "university-a", { ...curriculumPayload, expectedUpdatedAt: publishedCurriculum.updatedAt });
    assert.equal(immutableUpdate.statusCode, 409);

    const secondCurriculumResponse = await inject("POST", curriculumPath, "university-a", {
      ...curriculumPayload, title: "Bachelor of Computing 2028", effectiveFrom: "2028-09-01"
    });
    assert.equal(secondCurriculumResponse.statusCode, 201);
    const curriculumTwo = secondCurriculumResponse.json();
    const prematurePublish = await inject("POST", curriculumPath + "/" + curriculumTwo._id + "/publish",
      "university-a", { expectedUpdatedAt: curriculumTwo.updatedAt });
    assert.equal(prematurePublish.statusCode, 409);

    const retireFirst = await inject("POST", curriculumPath + "/" + curriculumOne._id + "/retire",
      "university-a", { expectedUpdatedAt: publishedCurriculum.updatedAt, reason: "Programme structure replaced by the approved 2028 version." });
    assert.equal(retireFirst.statusCode, 201);
    assert.equal(retireFirst.json().status, "retired");

    const publishSecond = await inject("POST", curriculumPath + "/" + curriculumTwo._id + "/publish",
      "university-a", { expectedUpdatedAt: curriculumTwo.updatedAt });
    assert.equal(publishSecond.statusCode, 201);
    assert.equal(publishSecond.json().status, "published");

    const archiveReferencedCourse = await inject("POST", "/academic/courses/" + activeCourse._id + "/archive",
      "university-a", { expectedUpdatedAt: activeCourse.updatedAt, reason: "Attempt to archive a course still required by a published curriculum." });
    assert.equal(archiveReferencedCourse.statusCode, 409);

    const curriculumEvents = await mongo.db.collection("outbox_events").find({
      tenantId: "university-a", eventType: { $regex: "^academic\\.curriculum\\." }
    }).toArray();
    assert.deepEqual(curriculumEvents.map(event => event.eventType).sort(), [
      "academic.curriculum.version.created",
      "academic.curriculum.version.created",
      "academic.curriculum.version.published",
      "academic.curriculum.version.published",
      "academic.curriculum.version.retired",
      "academic.curriculum.version.updated"
    ].sort());

    // Active offering registration, duplicate protection and reasoned withdrawal.
    const enrollmentCalendarResponse = await inject("POST", "/academic/calendars", "university-a", {
      academicYearCode: "AY-ENROLL-2027",
      name: "Enrollment Academic Year 2027",
      timezone: "UTC",
      startDate: "2027-01-01T00:00:00.000Z",
      endDate: "2027-12-31T23:59:59.999Z",
      terms: [{
        code: "SEM1", name: "Semester One",
        startDate: "2027-01-15T00:00:00.000Z",
        endDate: "2027-06-15T23:59:59.999Z"
      }]
    });
    assert.equal(enrollmentCalendarResponse.statusCode, 201);
    const enrollmentCalendar = enrollmentCalendarResponse.json();
    const publishEnrollmentCalendar = await inject("POST", "/academic/calendars/" + enrollmentCalendar._id + "/publish", "university-a");
    assert.equal(publishEnrollmentCalendar.statusCode, 201);

    const offeringResponse = await inject("POST", "/academic/course-offerings", "university-a", {
      code: "CURR101-ENROLL-2027",
      courseId: activeCourse._id,
      calendarId: enrollmentCalendar._id,
      termCode: "SEM1",
      organizationId: departmentA._id
    });
    assert.equal(offeringResponse.statusCode, 201);
    const enrollmentOfferingDraft = offeringResponse.json();
    const activateOffering = await inject("POST", "/academic/course-offerings/" + enrollmentOfferingDraft._id + "/activate",
      "university-a", { expectedUpdatedAt: enrollmentOfferingDraft.updatedAt });
    assert.equal(activateOffering.statusCode, 201);
    const activeEnrollmentOffering = activateOffering.json();

    const offeringRegistry = await inject("GET",
      "/academic/resources?resourceType=course_offering&status=active&limit=100", "university-a");
    assert.equal(offeringRegistry.statusCode, 200);
    assert.ok(offeringRegistry.json().items.some(item => item.resourceId === activeEnrollmentOffering._id));

    const enrollmentStudent = await inject("POST", "/academic/resources", "university-a", {
      resourceType: "student", resourceId: "student-enroll-2027", displayName: "Enrollment Test Student"
    });
    assert.equal(enrollmentStudent.statusCode, 201);

    const enrollmentPayload = {
      resourceType: "enrollment",
      resourceId: "enrollment-record-2027-1",
      displayName: "Enrollment Test Student",
      parentResourceType: "course_offering",
      parentResourceId: activeEnrollmentOffering._id,
      studentResourceId: "student-enroll-2027"
    };
    const enrolled = await inject("POST", "/academic/resources", "university-a", enrollmentPayload);
    assert.equal(enrolled.statusCode, 201);
    const duplicateEnrollment = await inject("POST", "/academic/resources", "university-a", {
      ...enrollmentPayload, resourceId: "enrollment-record-2027-duplicate"
    });
    assert.equal(duplicateEnrollment.statusCode, 409);

    const enrollmentListPath = "/academic/resources?resourceType=enrollment&parentResourceType=course_offering&parentResourceId=" +
      encodeURIComponent(activeEnrollmentOffering._id) + "&status=active&limit=100";
    const activeEnrollmentList = await inject("GET", enrollmentListPath, "university-a");
    assert.equal(activeEnrollmentList.statusCode, 200);
    assert.equal(activeEnrollmentList.json().items.length, 1);
    assert.equal(activeEnrollmentList.json().items[0].studentResourceId, undefined);
    const enrollmentRecord = activeEnrollmentList.json().items[0];
    const crossTenantEnrollmentList = await inject("GET", enrollmentListPath, "university-b");
    assert.equal(crossTenantEnrollmentList.statusCode, 200);
    assert.equal(crossTenantEnrollmentList.json().items.length, 0);

    const withdrawn = await inject("POST", "/academic/resources/enrollment/" + enrollmentRecord.resourceId + "/archive",
      "university-a", {
        reason: "Student requested withdrawal before the registration deadline.",
        expectedUpdatedAt: enrollmentRecord.updatedAt
      });
    assert.equal(withdrawn.statusCode, 201);
    assert.equal(withdrawn.json().status, "archived");
    const activeEnrollmentListAfterWithdrawal = await inject("GET", enrollmentListPath, "university-a");
    assert.equal(activeEnrollmentListAfterWithdrawal.json().items.length, 0);

    const reEnrolled = await inject("POST", "/academic/resources", "university-a", {
      ...enrollmentPayload, resourceId: "enrollment-record-2027-2"
    });
    assert.equal(reEnrolled.statusCode, 201);
    const enrollmentEvents = await mongo.db.collection("outbox_events").find({
      tenantId: "university-a", eventType: "academic.resource.archived",
      "payload.resourceType": "enrollment"
    }).toArray();
    assert.equal(enrollmentEvents.length, 1);
    assert.equal(enrollmentEvents[0].payload.reason, "Student requested withdrawal before the registration deadline.");

    const missingTenant = await inject("GET", "/academic/calendars");
    assert.equal(missingTenant.statusCode, 400);

    const spoofedTenant = await inject("GET", "/academic/organizations", "university-c");
    assert.equal(spoofedTenant.statusCode, 403);
  } finally {
    if (mongo) {
      try { await mongo.db.dropDatabase(); } catch { /* Preserve the original integration failure. */ }
    }
    if (app) await app.close().catch(() => undefined);
    if (previousUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousUri;
    if (previousDatabase === undefined) delete process.env.MONGODB_DATABASE;
    else process.env.MONGODB_DATABASE = previousDatabase;
  }
});

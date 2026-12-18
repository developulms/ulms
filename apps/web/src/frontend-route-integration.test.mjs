import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const macEnvironment = await readFile(new URL("./MacEnvironmentConsole.tsx", import.meta.url), "utf8");

const tenantScopedApiWorkspaces = [
  ["AcademicCalendarPolicyWorkspace", 'view==="calendarPolicies"'],
  ["InstitutionalResourceWorkspace", 'view==="institutionalResources"'],
  ["GradebookWorkspace", '(view==="gradebook"||view==="assessment")'],
  ["CourseOfferingWorkspace", 'view==="courses"'],
  ["CurriculumWorkspace", 'view==="academicStructure"'],
  ["EnrollmentWorkspace", 'view==="enrolment"'],
  ["AdmissionsWorkspace", 'view==="admissions"'],
  ["StudentReleasedResultsWorkspace", 'view==="studentPortal"'],
  ["StudentEnrollmentWorkspace", 'view==="studentPortal"']
];

test("every specialized tenant API workspace is imported and mounted on its canonical route", () => {
  for (const [component, route] of tenantScopedApiWorkspaces) {
    assert.ok(app.includes(component), component + " must be imported and rendered by App");
    assert.ok(app.includes(route), component + " must have an explicit route condition");
    const componentIndex = app.lastIndexOf("<" + component);
    assert.ok(componentIndex >= 0, component + " must have a JSX mount point");
    const mount = app.slice(componentIndex, componentIndex + 500);
    assert.match(mount, /request=\{request\}/, component + " must receive the authenticated API request client");
    assert.match(mount, /key=\{[^}]*activeTenant/, component + " must reset tenant-bound state when tenant context changes");
  }
});

test("nested student registration workflow is composed through the student enrollment adapter", async () => {
  const adapter = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  const registration = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(adapter, /import StudentCourseRegistrationWorkspace from "\.\/StudentCourseRegistrationWorkspace"/);
  assert.match(adapter, /<StudentCourseRegistrationWorkspace request=\{request\} \/>/);
  assert.match(registration, /"\/academic\/enrollments\/me\/available-offerings"/);
  assert.match(registration, /"\/academic\/enrollments\/me"/);
});

test("calendar dependency workspace remains bound to its selected calendar and term", () => {
  assert.match(app, /<AcademicTermDependenciesWorkspace key=\{\(activeTenant\|\|"no-active-tenant"\)\+":"\+termDependencyTarget\.calendarId\+":"\+termDependencyTarget\.termCode\} request=\{request\}/);
});

test("privileged platform workspaces receive only the current authenticated access token", () => {
  for (const [component, route] of [
    ["MacDemoDataConsole", 'view==="mac"'],
    ["MacEnvironmentConsole", 'view==="macEnvironment"'],
    ["MadOperationsOverview", 'view==="mad"'],
    ["MacAuthorizationPolicyConsole", 'view==="policies"'],
    ["MacPlatformAuditConsole", 'view==="audit"']
  ]) {
    assert.ok(app.includes(component), component + " must be mounted");
    assert.ok(app.includes(route), component + " must have an explicit route");
    const index = app.lastIndexOf("<" + component);
    const mount = app.slice(index, index + 350);
    assert.match(mount, /accessToken=\{authenticated\?getAccessToken\(\)\?\?undefined:undefined\}/,
      component + " must not receive an unauthenticated or stale token");
  }
});

test("generic domain routes remain an explicit fallback rather than silently replacing specialized API workspaces", () => {
  const fallback = app.lastIndexOf("<DomainWorkspace");
  assert.ok(fallback >= 0, "generic workspace fallback must remain available for unfinished domains");
  for (const [component] of tenantScopedApiWorkspaces) {
    assert.ok(app.lastIndexOf("<" + component) < fallback,
      component + " must be resolved before the generic domain fallback");
  }
});

test("admissions remains visibly partial until acceptance provisions the student lifecycle", () => {
  const overview = app.slice(app.indexOf("function Overview("));
  assert.match(overview, /partialSlices=new Set<View>\(\["learning","assessment","admissions"\]\)/);
  assert.doesNotMatch(overview, /connectedSlices=new Set<View>\([^;]*"admissions"/);
});

test("cloud and hosting workspace is nested behind the MAC environment control-plane session gate", () => {
  const hostingRoute = app.split('view==="hosting"')[1]?.split(':\n <DomainWorkspace')[0] ?? "";
  assert.match(hostingRoute, /MacEnvironmentConsole/);
  assert.match(hostingRoute, /accessToken=\{authenticated\?getAccessToken\(\)\?\?undefined:undefined\}/);
  assert.match(hostingRoute, /platformAdminVerified=\{platformHostingAccess\}/);
  assert.match(app, /request<{authorized:boolean}>\("\\/platform\\/mac\\/access\\/hosting"/);
  assert.match(app, /setPlatformHostingAccess\(result\.authorized===true\)/);
  assert.match(hostingRoute, /HostingDeploymentWorkspace/);
});

test("MAC environment console withholds all nested hosting controls when no authenticated token is supplied", () => {
  const guestBranch = macEnvironment.split("if (!accessToken || !platformAdminVerified)")[1]?.split("\n  }")[0] ?? "";
  assert.match(guestBranch, /return <section/);
  assert.doesNotMatch(guestBranch, /children/);
  assert.match(macEnvironment, /children && <section className="mac-panel" aria-label="Privileged hosting workspace">/);
});

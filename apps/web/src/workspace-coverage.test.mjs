import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ROLE_WORKSPACES } from "./role-workspaces.mjs";
import { FACULTY_WORKSPACE_GROUPS } from "./faculty-workspace.mjs";
import { getModuleWorkspaceRoute, getSupportedModuleWorkstreams } from "./module-workspace-route.mjs";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const domain = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
const catalogue = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const preferencesSource = await readFile(new URL("./PreferencesWorkspace.tsx", import.meta.url), "utf8");
const preferencesStyles = await readFile(new URL("./styles.css", import.meta.url), "utf8");

function unionMembers(source, typeName) {
  const match = source.match(new RegExp("type " + typeName + " = ([^;]+);"));
  assert.ok(match, typeName + " must remain declared");
  return match[1].split("|").map(value => value.trim().replace(/^["']|["']$/g, ""));
}

function objectKeys(source, expression) {
  return [...source.matchAll(expression)].map(match => match[1]);
}

const appViews = unionMembers(app, "View");
const navigationSource = app.split("const groups:")[1]?.split("const meta:")[0] ?? "";
const metadataSource = app.split("const meta:")[1]?.split("function viewFromLocation")[0] ?? "";
const navigationViews = objectKeys(navigationSource, /id:"([^"]+)"/g);
const metadataViews = objectKeys(metadataSource, /^\s*([A-Za-z][A-Za-z0-9]*):\{title:/gm);

const domainViews = unionMembers(domain, "DomainView");
const domainConfigSource = domain.split("const config:")[1]?.split("const workspaceShortcuts")[0] ?? "";
const domainConfigViews = objectKeys(domainConfigSource, /^\s*([A-Za-z][A-Za-z0-9]*):(?:\{|plannedWorkspace\()/gm);

const catalogueDeclaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = catalogue.indexOf(catalogueDeclaration);
assert.notEqual(declarationIndex, -1, "the canonical module catalogue declaration must exist");
const arrayStart = catalogue.indexOf("[", declarationIndex + catalogueDeclaration.length);
const arrayEnd = catalogue.lastIndexOf("];");
assert.ok(arrayStart >= 0 && arrayEnd > arrayStart, "the module catalogue must contain a JSON-compatible record array");
const modules = JSON.parse(catalogue.slice(arrayStart, arrayEnd + 1));

test("every application view is reachable from navigation and has page metadata", () => {
  assert.equal(new Set(appViews).size, appViews.length, "application view IDs must be unique");
  for (const view of appViews) {
    assert.ok(navigationViews.includes(view), view + " is missing from primary navigation");
    assert.ok(metadataViews.includes(view), view + " is missing page metadata");
  }
  for (const view of navigationViews) {
    assert.ok(appViews.includes(view), "navigation contains unknown view " + view);
  }
});

test("domain workspace state is isolated when the active tenant or destination changes", () => {
  assert.match(app, /<DomainWorkspace key=\{\x60\$\{activeTenant\?\?"no-active-tenant"\}:\$\{view\}\x60\}/);
});

test("every generic domain workspace has a complete configuration", () => {
  assert.equal(new Set(domainViews).size, domainViews.length, "domain view IDs must be unique");
  for (const view of domainViews) {
    assert.ok(domainConfigViews.includes(view), view + " is missing its workspace configuration");
  }
  for (const view of domainConfigViews) {
    assert.ok(domainViews.includes(view), "workspace config contains unknown view " + view);
  }
});

test("all canonical catalogue workstreams are represented by domain workspace configurations", () => {
  assert.equal(modules.length, 91, "the canonical scope must remain 91 modules");
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  for (const workstream of workstreams) {
    assert.ok(domainConfigSource.includes(JSON.stringify(workstream)), "missing workspace coverage for workstream: " + workstream);
  }
});

test("every catalogue workstream resolves to a reachable, configured application workspace", () => {
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  assert.deepEqual(new Set(getSupportedModuleWorkstreams()), new Set(workstreams),
    "route registry must cover exactly the canonical catalogue workstreams");
  for (const workstream of workstreams) {
    const route = getModuleWorkspaceRoute(workstream);
    assert.ok(route, "missing route for workstream: " + workstream);
    assert.ok(appViews.includes(route), workstream + " resolves to an unknown application view: " + route);
    assert.ok(navigationViews.includes(route), workstream + " resolves to a view absent from navigation: " + route);
    assert.ok(metadataViews.includes(route), workstream + " resolves to a view without page metadata: " + route);
    if (route === "mac") assert.ok(app.includes('view==="mac"?<MacDemoDataConsole'), "MAC must resolve to its dedicated authenticated console");
    else if (route === "mad") assert.ok(app.includes('view==="mad"?<MadOperationsOverview'), "MAD must resolve to its dedicated operations dashboard");
    else assert.ok(domainConfigViews.includes(route), workstream + " resolves to a view without domain workspace configuration: " + route);
  }
});

test("planned domain workspaces explicitly avoid fabricated records and simulated transactions", () => {
  assert.match(domain, /No sample records are shown/);
  assert.match(domain, /no business transaction is simulated/);
  assert.match(domain, /Backend operation and permission contract required/);
});

test("the overview discovers every workspace outside the personal launcher and features MAC/MAD separately", () => {
  const overview = app.split("function Overview(")[1]?.split("\nfunction CalendarPanel(")[0] ?? "";
  assert.match(overview, /const cards=groups/);
  assert.match(overview, /\.flatMap\(group=>group\.items/);
  assert.match(overview, /group\.title!=="MY WORKSPACE"/);
  assert.match(overview, /item\.id!=="mac"&&item\.id!=="mad"/);
  assert.match(overview, /aria-label="All university workspaces"/);
  assert.match(overview, /API-backed slice · broader lifecycle pending/);
  assert.match(overview, /Partial API coverage · workflows pending/);
  assert.match(overview, /Foundation only · API integration pending/);
  assert.match(overview, /verified platform grants, pending demo-data approvals, tenant memberships, demo-data lifecycle counts and recent platform-admin action outcomes/);
  assert.match(overview, /Broader health, resource, finance and alert metrics remain pending authoritative integrations/);
  assert.match(overview, /partialSlices=new Set<View>\(\["learning","assessment","admissions"\]\)/);
});
test("finance workspace exposes read-only reconciliation preview and approval safeguards", () => {
  const finance = domain.split("finance:")[1]?.split("\n")[0] ?? "";
  for (const requirement of ["Preview settlement batches", "separately by currency", "maker-checker", "read-only", "tenant-scoped", "never approve a batch", "ledger entries", "immutable audit/outbox"]) {
    assert.ok(finance.includes(requirement), "finance workspace is missing requirement: " + requirement);
  }
});

test("academic administration workspace exposes progression policy and human-review safeguards", () => {
  const academic = domain.split("academicAdmin:")[1]?.split("\n")[0] ?? "";
  for (const requirement of ["progression criteria", "explainable standing outcomes", "pending grades", "appeals", "transfer-credit", "advisory", "authorized human review", "audit evidence"]) {
    assert.ok(academic.includes(requirement), "academic administration workspace is missing requirement: " + requirement);
  }
});

test("attendance workspace exposes scoped capture, correction and offline governance requirements", () => {
  const attendance = domain.split("timetableAttendance:")[1]?.split("\n")[0] ?? "";
  for (const requirement of ["present, late, absent or excused", "correction with a reason", "tenant", "optimistic concurrency", "idempotent", "re-authorized during synchronization", "no attendance transaction is simulated"]) {
    assert.ok(attendance.includes(requirement), "attendance workspace is missing requirement: " + requirement);
  }
});

test("role and faculty workspace destinations resolve to real application routes", () => {
  const roleRoutes = Object.values(ROLE_WORKSPACES).flatMap(role =>
    role.groups.flatMap(group => group.items.map(item => item.id))
  );
  const facultyRoutes = FACULTY_WORKSPACE_GROUPS.flatMap(group =>
    group.items.map(item => item.id)
  );
  const shortcutSource = domain.split("const workspaceShortcuts:")[1]?.split("function Pill(")[0] ?? "";
  const shortcutRoutes = objectKeys(shortcutSource, /view:"([^"]+)"/g);
  for (const [label, routes] of [["role", roleRoutes], ["faculty", facultyRoutes], ["domain shortcut", shortcutRoutes]]) {
    for (const route of routes) {
      assert.ok(appViews.includes(route), label + " destination has no application view: " + route);
      assert.ok(navigationViews.includes(route), label + " destination is missing from navigation: " + route);
      assert.ok(metadataViews.includes(route), label + " destination has no page metadata: " + route);
    }
  }
});

test("settings navigation exposes functional local preferences with accessibility controls", () => {
  assert.ok(app.includes('view==="settings"?<PreferencesWorkspace/>'));
  assert.match(preferencesSource, /aria-labelledby="preferences-density-title"/);
  assert.match(preferencesSource, /aria-labelledby="preferences-motion-title"/);
  assert.match(preferencesSource, /role="status" aria-live="polite"/);
  assert.match(preferencesSource, /Restore defaults/);
  assert.match(preferencesStyles, /data-ulms-density="compact"/);
  assert.match(preferencesStyles, /data-ulms-motion="reduced"/);
});

test("academic calendar register supports tenant-record search, lifecycle filtering and accessible empty results", () => {
  const calendarPanel = app.split("function CalendarPanel(")[1]?.split("\nfunction CalendarHistoryPanel(")[0] ?? "";
  assert.match(calendarPanel, /Search academic calendars/);
  assert.match(calendarPanel, /Filter academic calendars by status/);
  assert.match(calendarPanel, /visibleRows/);
  assert.match(calendarPanel, /Showing \{visibleRows\.length\} of \{rows\.length\} academic calendars/);
  assert.match(calendarPanel, /No matching calendars/);
  assert.match(calendarPanel, /Clear filters/);
});

test("organization hierarchy supports accessible name/code/type discovery", () => {
  const organizationPanel = app.split("function OrganizationPanel(")[1] ?? "";
  assert.match(organizationPanel, /Search academic organizations/);
  assert.match(organizationPanel, /Filter organizations by type/);
  assert.match(organizationPanel, /visibleRows/);
  assert.match(organizationPanel, /Showing \{visibleRows\.length\} of \{rows\.length\} \{view\} organizations/);
  assert.match(organizationPanel, /No matching organizations/);
  assert.match(organizationPanel, /Clear filters/);
});

test("every recovered original navigation destination has an explicit current route mapping", () => {
  const recoveredRouteMap = {
    mac: "mac", policies: "policies", audit: "audit", tenant: "tenant", mad: "mad",
    "tenant-management": "tenantLifecycle", "identity-access": "identityAccess",
    gradebook: "gradebook", "student-results": "studentPortal", admissions: "admissions",
    "student-records": "students", "academic-structure": "academicStructure",
    courses: "courses", "learning-content": "learningContent", assessments: "assessment",
    transcripts: "records", "timetable-attendance": "timetableAttendance",
    communications: "communications", notifications: "notifications", finance: "finance",
    staff: "staff", library: "library", "student-services": "studentServices",
    research: "research", quality: "quality", facilities: "facilities", reporting: "reporting",
    search: "search", "records-management": "recordsManagement", hosting: "hosting",
    "ai-gateway": "aiGateway", agents: "agents", marketplace: "marketplace",
    developer: "developer", partners: "partners", devices: "devices",
    "tenant-lifecycle": "tenantLifecycle", billing: "billing"
  };
  assert.equal(Object.keys(recoveredRouteMap).length, 38);
  for (const [originalId, currentRoute] of Object.entries(recoveredRouteMap)) {
    assert.ok(appViews.includes(currentRoute), originalId + " has no current application route");
    assert.ok(navigationViews.includes(currentRoute), originalId + " has no current navigation entry");
    assert.ok(metadataViews.includes(currentRoute), originalId + " has no page metadata");
  }
});

test("institutional resource registry is a routed API-backed workspace with explicit metadata boundaries", () => {
  const component = app.includes('import InstitutionalResourceWorkspace from "./InstitutionalResourceWorkspace";');
  assert.equal(component, true);
  assert.match(app, /view==="institutionalResources"\?<>[\s\S]*?<InstitutionalResourceWorkspace/);
  const workspace = app.split('view==="institutionalResources"')[1]?.split('view==="gradebook"')[0] ?? "";
  assert.match(workspace, /InstitutionalResourceWorkspace/);
});

test("frontend readiness labels never equate a partial API slice or roadmap progress with a completed workspace", () => {
  assert.ok(app.includes("API-backed slice · broader lifecycle pending"));
  assert.ok(app.includes("Partial API coverage · workflows pending"));
  assert.ok(app.includes("Foundation only · API integration pending"));
  assert.match(domain, /<Pill tone="amber">Roadmap: \{item\.status\} · acceptance pending<\/Pill>/);
  assert.doesNotMatch(domain, /tone=\{item\.status===\"In progress\"\?\"green\"/);
});

test("learning workspace exposes the LRN-008 discussion and moderation lifecycle without simulating backend completion", () => {
  const learning = domain.split("learning:{")[1]?.split("assessment:{")[0] ?? "";
  for (const phrase of ["course discussions or instructor announcements", "Create threads and plain-text replies", "authorized moderation queue", "Hide or restore content, lock or unlock a thread", "immutable audit evidence", "safely encoded at render time", "does not simulate persistence"]) {
    assert.ok(learning.includes(phrase), "learning workspace is missing discussion acceptance detail: " + phrase);
  }
});


test("developer, analytics and finance workspaces expose their new policy foundations and security boundaries", () => {
  const developer = domain.split("developer:{")[1]?.split("devices:{")[0] ?? "";
  const finance = domain.split("finance:{")[1]?.split("library:{")[0] ?? "";
  const reporting = domain.split("reporting:{")[1]?.split("search:")[0] ?? "";
  for (const phrase of ["route-major version", "schema references", "deprecation/sunset chronology", "idempotency requirements", "gateway routes, runtime enforcement"]) {
    assert.ok(developer.includes(phrase), "developer workspace missing policy control: " + phrase);
  }
  for (const phrase of ["scholarship, sponsorship and waiver proposals", "eligibility evidence", "independent maker-checker approval", "Award proposals are not approvals"]) {
    assert.ok(finance.includes(phrase), "finance workspace missing award governance: " + phrase);
  }
  for (const phrase of ["governed metric definitions", "bounded time windows", "cohort suppression", "stale-data warnings", "query execution, source adapters"]) {
    assert.ok(reporting.includes(phrase), "analytics workspace missing metric governance: " + phrase);
  }
});

test("LIB-001 resolves to its dedicated authenticated tenant-scoped catalogue workspace", () => {
  assert.equal(getModuleWorkspaceRoute("Library services", "LIB-001"), "library");
  assert.match(app, /import LibraryWorkspace from "\\.\/LibraryWorkspace"/);
  assert.match(app, /view==="library"\\?<LibraryWorkspace key=\\{activeTenant\\|\\|"no-active-tenant"\\} request=\\{request\\}\\/>/);
});

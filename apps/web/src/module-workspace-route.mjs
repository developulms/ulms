const WORKSTREAM_ROUTES = Object.freeze({
  "Platform and tenant foundations": "tenant",
  "Identity and access management": "identityAccess",
  "Academic administration": "academicAdmin",
  "Learning operations": "learning",
  "Grades and academic records": "records",
  "Student, staff and faculty": "students",
  "Finance and payments": "finance",
  "Library services": "library",
  "Communication and notices": "communications",
  "Master Admin Console": "mac",
  "Master Admin Dashboard": "mad",
  "Integration and orchestration": "integrations",
  "Developer ecosystem": "developer",
  "Offline and device capabilities": "devices",
  "Operations and reliability": "platformOperations",
  "Reporting, search and data insights": "reporting"
});

const MODULE_ROUTE_OVERRIDES = Object.freeze({
  "PLT-003": "macConfig",
  "ANA-004": "search"
});

export function getModuleWorkspaceRoute(workstream, moduleId) {
  if (typeof moduleId === "string" && Object.hasOwn(MODULE_ROUTE_OVERRIDES, moduleId)) {
    return MODULE_ROUTE_OVERRIDES[moduleId];
  }
  return typeof workstream === "string" && Object.hasOwn(WORKSTREAM_ROUTES, workstream)
    ? WORKSTREAM_ROUTES[workstream]
    : undefined;
}

export function getSupportedModuleWorkstreams() {
  return Object.keys(WORKSTREAM_ROUTES);
}

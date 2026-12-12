export type ModuleWorkspaceRoute =
  | "tenant" | "identityAccess" | "academicAdmin" | "learning" | "records"
  | "students" | "finance" | "library" | "communications" | "mac" | "mad"
  | "integrations" | "developer" | "devices" | "platformOperations" | "reporting";

export function getModuleWorkspaceRoute(workstream: string): ModuleWorkspaceRoute | undefined;
export function getSupportedModuleWorkstreams(): string[];

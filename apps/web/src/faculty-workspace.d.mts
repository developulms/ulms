export type FacultyWorkspaceRoute = "learning" | "assessment" | "gradebook" | "calendar" | "organizations" | "courses" | "students" | "records" | "communications";
export const FACULTY_WORKSPACE_GROUPS: readonly {
  id: string; title: string; description: string;
  items: readonly { id: FacultyWorkspaceRoute; label: string; description: string; status: "connected" | "workspace" }[];
}[];
export function getFacultyWorkspaceRoutes(): FacultyWorkspaceRoute[];

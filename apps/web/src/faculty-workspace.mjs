export const FACULTY_WORKSPACE_GROUPS = Object.freeze([
  Object.freeze({
    id: "teaching",
    title: "Teaching & assessment",
    description: "Course delivery and assessment activities.",
    items: Object.freeze([
      Object.freeze({ id: "learning", label: "Learning spaces", description: "Course spaces and learning activities.", status: "workspace" }),
      Object.freeze({ id: "assessment", label: "Assessment", description: "Assessment tasks, submissions and feedback.", status: "workspace" }),
      Object.freeze({ id: "gradebook", label: "Gradebook", description: "Assessment definitions and controlled opening.", status: "connected" })
    ])
  }),
  Object.freeze({
    id: "academic",
    title: "Academic responsibilities",
    description: "Academic structures and institutional communication.",
    items: Object.freeze([
      Object.freeze({ id: "calendar", label: "Academic calendars", description: "Published academic years and terms.", status: "connected" }),
      Object.freeze({ id: "organizations", label: "Academic organizations", description: "Faculty, school and department hierarchy.", status: "connected" }),
      Object.freeze({ id: "courses", label: "Courses & curriculum", description: "Course and programme workspace.", status: "workspace" }),
      Object.freeze({ id: "students", label: "Student records", description: "Authorized student record workspace.", status: "workspace" }),
      Object.freeze({ id: "records", label: "Grades & transcripts", description: "Academic records and transcript services.", status: "workspace" }),
      Object.freeze({ id: "communications", label: "Communications", description: "Notices and institution messaging.", status: "workspace" })
    ])
  })
]);

export function getFacultyWorkspaceRoutes(groups = FACULTY_WORKSPACE_GROUPS) {
  return groups.flatMap(group => group.items.map(item => item.id));
}

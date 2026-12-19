import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

test("shared ULMS primitives render semantic, accessible server markup", async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    root,
    appType: "custom",
    server: { middlewareMode: true },
  });

  try {
    const ui = await vite.ssrLoadModule("/src/ui/Primitives.tsx");
    const markup = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(ui.PageHeader, {
        eyebrow: "ACADEMIC",
        title: "Course workspace",
        description: "Manage course activity.",
      }),
      React.createElement(ui.SectionCard, {
        title: "Current term",
        description: "Published academic period.",
      }, React.createElement("p", null, "Semester one")),
      React.createElement(ui.StatusBadge, { variant: "success" }, "Published"),
      React.createElement(ui.FeedbackPanel, {
        kind: "denied",
        title: "Access denied",
        message: "Your current role cannot perform this action.",
      }),
      React.createElement(ui.FormField, {
        id: "institution-email",
        label: "Institution email",
        required: true,
        hint: "Use your institutional address.",
        error: "Enter a valid institutional email.",
      }, React.createElement("input", { type: "email" })),
      React.createElement(ui.DataTable, {
        caption: "Active courses",
        columns: [{ key: "code", header: "Course code", render: row => row.code }],
        rows: [],
        rowKey: row => row.code,
        emptyMessage: "No active courses are available.",
      }),
      React.createElement(ui.WorkspaceTabs, {
        label: "Course sections",
        tabs: [
          { id: "overview", label: "Overview", content: React.createElement("p", null, "Course summary") },
          { id: "resources", label: "Resources", content: React.createElement("p", null, "Learning resources") },
        ],
      })
    ));

    assert.match(markup, /<h1[^>]*>Course workspace<\/h1>/);
    assert.match(markup, /aria-labelledby="[^"]+"><header/);
    assert.match(markup, /ulms-status-success[^>]*>Published/);
    assert.match(markup, /role="alert"[^>]*aria-live="assertive"/);
    assert.match(markup, /<label for="institution-email">Institution email/);
    assert.match(markup, /aria-describedby="[^"]+"/);
    assert.match(markup, /aria-invalid="true"/);
    assert.match(markup, /<caption>Active courses<\/caption>/);
    assert.match(markup, /scope="col"/);
    assert.match(markup, /No active courses are available\./);
    assert.match(markup, /role="tablist" aria-label="Course sections"/);
    assert.match(markup, /role="tab"[^>]*aria-selected="true"/);

    assert.match(markup, /role="tabpanel"/);

    const macPolicy = await vite.ssrLoadModule("/src/MacAuthorizationPolicyConsole.tsx");
    const madOverview = await vite.ssrLoadModule("/src/MadOperationsOverview.tsx");
    const privilegedMarkup = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(macPolicy.MacAuthorizationPolicyConsole),
      React.createElement(madOverview.MadOperationsOverview),
    ));
    assert.match(privilegedMarkup, /Authorization policy management/);
    assert.match(privilegedMarkup, /verified platform administrator OIDC session/);
    assert.match(privilegedMarkup, /Platform operations overview/);

    assert.match(privilegedMarkup, /Administrator session required/);

    const admissions = await vite.ssrLoadModule("/src/AdmissionsWorkspace.tsx");
    const enrollment = await vite.ssrLoadModule("/src/EnrollmentWorkspace.tsx");
    const studentRegistration = await vite.ssrLoadModule("/src/StudentCourseRegistrationWorkspace.tsx");
    const request = async () => ({ items: [], limit: 100 });
    const academicMarkup = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(admissions.default, { request }),
      React.createElement(enrollment.default, { request }),
      React.createElement(studentRegistration.default, { request }),
    ));
    assert.match(academicMarkup, /Admissions &amp; applicants/);
    assert.match(academicMarkup, /Admissions intake register/);
    assert.match(academicMarkup, /Submit an application/);
    assert.match(academicMarkup, /Student enrolment/);

    assert.match(academicMarkup, /Course registration/);

    const [courses, curriculum, faculty, resources, gradebook, device, calendarPolicy, macEnvironment] = await Promise.all([
      vite.ssrLoadModule("/src/CourseOfferingWorkspace.tsx"),
      vite.ssrLoadModule("/src/CurriculumWorkspace.tsx"),
      vite.ssrLoadModule("/src/FacultyWorkspace.tsx"),
      vite.ssrLoadModule("/src/InstitutionalResourceWorkspace.tsx"),
      vite.ssrLoadModule("/src/GradebookWorkspace.tsx"),
      vite.ssrLoadModule("/src/DeviceWorkspace.tsx"),
      vite.ssrLoadModule("/src/AcademicCalendarPolicyWorkspace.tsx"),
      vite.ssrLoadModule("/src/MacEnvironmentConsole.tsx"),
    ]);
    const broadWorkspaceMarkup = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(courses.default, { request }),
      React.createElement(curriculum.default, { request }),
      React.createElement(faculty.default, { onNavigate: () => {} }),
      React.createElement(resources.default, { request }),
      React.createElement(gradebook.default, { request }),
      React.createElement(device.default),
      React.createElement(calendarPolicy.default, { request }),
      React.createElement(macEnvironment.MacEnvironmentConsole),
    ));
    assert.match(broadWorkspaceMarkup, /Loading tenant courses, published calendars, organizations and offerings/);
    assert.match(broadWorkspaceMarkup, /Programmes &amp; curriculum/);
    assert.match(broadWorkspaceMarkup, /Faculty workspace/);
    assert.match(broadWorkspaceMarkup, /Loading tenant resource registry/);
    assert.match(broadWorkspaceMarkup, /Course offering/);
    assert.match(broadWorkspaceMarkup, /Device readiness/);
    assert.match(broadWorkspaceMarkup, /Academic calendar policies/);
    assert.match(broadWorkspaceMarkup, /Environment configuration control/);

  } finally {
    await vite.close();
  }
});


test("all planned domain workspaces render explicit unavailable states and navigable module scope", async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    root,
    appType: "custom",
    server: { middlewareMode: true },
  });
  try {
    const domain = await vite.ssrLoadModule("/src/DomainWorkspace.tsx");
    const views = [
      "policies", "audit", "identityAccess", "tenantLifecycle", "admissions",
      "academicStructure", "learningContent", "timetableAttendance", "notifications",
      "research", "quality", "facilities", "reporting", "search", "recordsManagement",
      "hosting", "aiGateway", "agents", "marketplace", "partners", "billing", "studentServices",
    ];
    for (const view of views) {
      const markup = renderToStaticMarkup(React.createElement(domain.default, { view, onNavigate: () => {} }));
      assert.match(markup, /Not connected · unavailable for transactions/, `${view} must disclose its unavailable integration state`);
      assert.match(markup, /Record types in scope/, `${view} must identify intended record categories`);
      assert.match(markup, /Intended institutional records for this workspace; live records are not loaded here\\./, `${view} must not imply static scope labels are API data`);
      assert.match(markup, /API pending/, `${view} must not imply that planned records are live`);
      assert.match(markup, /Module scope/, `${view} must expose its catalogue scope`);
    }
  } finally {
    await vite.close();
  }
});

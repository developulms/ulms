import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

test("shared ULMS primitives render semantic, accessible server markup", async () => {
  const vite = await createServer({
    configFile: false,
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
    assert.match(academicMarkup, /Enrollment/);
    assert.match(academicMarkup, /Student course registration/);


  } finally {
    await vite.close();
  }
});

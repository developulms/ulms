import { FACULTY_WORKSPACE_GROUPS, type FacultyWorkspaceRoute } from "./faculty-workspace.mjs";

export default function FacultyWorkspace({ onNavigate }: { onNavigate: (view: FacultyWorkspaceRoute) => void }) {
  return (
    <div className="workspace-stack">
      <section className="panel">
        <p className="eyebrow">ROLE WORKSPACE</p>
        <div className="panel-head">
          <div><h2>Faculty workspace</h2><p>Teaching, assessment and academic responsibilities in one navigable workspace.</p></div>
          <span className="pill green"><i />Authenticated workspace</span>
        </div>
        <div className="inline-note">Each destination applies its own tenant scope and server-side permission checks. A navigation link does not grant access or imply that an underlying workflow is implemented.</div>
      </section>
      {FACULTY_WORKSPACE_GROUPS.map(group => (
        <section className="panel" key={group.id} aria-labelledby={"faculty-group-" + group.id}>
          <div className="panel-head"><div><h2 id={"faculty-group-" + group.id}>{group.title}</h2><p>{group.description}</p></div></div>
          <div className="workspace-shortcut-grid">
            {group.items.map(item => (
              <button type="button" className="workspace-shortcut" key={item.id} onClick={() => onNavigate(item.id)}>
                <span>{item.label}</span>
                <small>{item.description}</small>
                <small className={item.status === "connected" ? "faculty-capability connected" : "faculty-capability"}>
                  {item.status === "connected" ? "API-backed entry point" : "Workspace foundation · domain API pending"}
                </small>
                <b aria-hidden="true">→</b>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

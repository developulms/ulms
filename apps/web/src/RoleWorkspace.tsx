import { ROLE_WORKSPACES, type RoleWorkspaceRoute, type RoleWorkspaceView } from "./role-workspaces.mjs";

export default function RoleWorkspace({ view, onNavigate }: { view: RoleWorkspaceView; onNavigate: (route: RoleWorkspaceRoute) => void }) {
  const role = ROLE_WORKSPACES[view];
  return (
    <div className="workspace-stack">
      <section className="panel">
        <p className="eyebrow">ROLE WORKSPACE</p>
        <div className="panel-head"><div><h2>{role.title}</h2><p>{role.description}</p></div></div>
        <div className="inline-note">Destinations enforce their own tenant scope and server-side authorization. Capability labels distinguish connected operational consoles from domain workspaces awaiting their APIs.</div>
      </section>
      {role.groups.map(group => (
        <section className="panel" key={group.id} aria-labelledby={"role-group-" + group.id}>
          <div className="panel-head"><div><h2 id={"role-group-" + group.id}>{group.title}</h2><p>{group.description}</p></div></div>
          <div className="workspace-shortcut-grid">
            {group.items.map(item => (
              <button type="button" className="workspace-shortcut" key={item.id} onClick={() => onNavigate(item.id)}>
                <span>{item.label}</span>
                <small>{item.description}</small>
                <small className={"faculty-capability " + (item.status === "connected" ? "connected" : item.status === "console" ? "console" : "")}>
                  {item.status === "connected" ? "API-backed entry point" : item.status === "console" ? "Console UI present · platform API pending" : "Workspace foundation · domain API pending"}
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

type WorkspaceTabsProps<T extends string> = {
  openTabs: T[];
  active: T;
  labelFor: (id: T) => string;
  onSelect: (id: T) => void;
  onClose: (id: T) => void;
  panelId?: string;
};

export function WorkspaceTabs<T extends string>({
  openTabs,
  active,
  labelFor,
  onSelect,
  onClose,
  panelId = "workspace-tabpanel",
}: WorkspaceTabsProps<T>) {
  return (
    <div className="workspace-tabbar" aria-label="Open workspaces">
      <div className="workspace-tabs" role="tablist" aria-label="Open workspace tabs">
        {openTabs.map(id => {
          const label = labelFor(id);
          const selected = active === id;
          return (
            <div className={selected ? "workspace-tab is-active" : "workspace-tab"} key={id}>
              <button
                type="button"
                role="tab"
                id={`workspace-tab-${id}`}
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => onSelect(id)}
              >
                {label}
              </button>
              {openTabs.length > 1 && (
                <button
                  type="button"
                  className="workspace-tab-close"
                  aria-label={`Close ${label}`}
                  title={`Close ${label}`}
                  onClick={() => {
                    const focusTarget = getWorkspaceTabCloseFocusTarget(openTabs, active, id);
                    onClose(id);
                    if (focusTarget !== undefined) tabRefs.current.get(focusTarget)?.focus();
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

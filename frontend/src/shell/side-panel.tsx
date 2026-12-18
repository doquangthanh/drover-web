// The workspace's right side panel: one of Browser / Changes / Files beside the agent, with a divider to resize,
// a switcher, "open full page" and close. Only while the workspace itself is shown (a full-page view of the same
// kind would otherwise run twice).
import { PanelDivider } from "./panel-divider";
import { allActions } from "../actions/build-actions";
import { viewFor } from "../views/view-registry";
import { Icon } from "../ui/atoms/icon";
import { InSidePanel, PANELS, closePanel, togglePanel, useSidePanel, type PanelName } from "./side-panel-store";

export function SidePanel({ panel }: { panel: PanelName }) {
  const width = useSidePanel((s) => s.width);
  const View = viewFor(panel);
  return (
    <>
      <PanelDivider side="right" />
      <div className="side-panel" style={{ width }}>
        <div className="sp-head">
          <div className="sp-tabs" role="tablist">
            {PANELS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={id === panel} className={"sp-tab" + (id === panel ? " on" : "")}
                onClick={() => (id === panel ? undefined : togglePanel(id))}>{label}</button>
            ))}
          </div>
          <span className="grow" />
          <button className="ibtn" title="Open as a full page" aria-label="Open as a full page" onClick={() => { closePanel(); allActions.show(panel); }}>
            <Icon name="zoom" />
          </button>
          <button className="ibtn" title="Close the panel" aria-label="Close the panel" onClick={closePanel}><Icon name="close" /></button>
        </div>
        <div className="sp-body">
          <InSidePanel.Provider value={true}>{View ? <View /> : null}</InSidePanel.Provider>
        </div>
      </div>
    </>
  );
}

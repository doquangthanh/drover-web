// Content of #workspace: the selected tab's split layout (or only the focused pane when zoomed), or the welcome card.
// Recently shown tabs stay mounted underneath, hidden: switching space or tab back to one of them only flips its
// visibility. Their terminals keep their place in the page and their exact size, so nothing is re-parented, re-fitted
// or redrawn (re-attaching xterm made each switch slow in the WebKitGTK window).
import { useRef } from "react";
import { useStore } from "../core/store";
import { HostPortal } from "../shell/host-portal";
import { TabLayer } from "./tab-layer";
import { nextWarmTabs } from "./warm-tabs";
import { SidePanel } from "../shell/side-panel";
import { useSidePanel, useWideWindow } from "../shell/side-panel-store";
import { WelcomeCard } from "./welcome-card";

const STACK = { display: "grid", gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)", flex: 1, minWidth: 0, minHeight: 0 };

function TabLayers() {
  const tabId = useStore((s) => s.ui.tabId);
  const tabById = useStore((s) => s.tabById);
  const warm = useRef<string[]>([]);
  warm.current = nextWarmTabs(warm.current, tabId, new Set(tabById.keys()));
  const current = tabId ? tabById.get(tabId) : undefined;
  if (!current || !(current.layout || current.zoomed)) return <WelcomeCard />;
  return (
    <div style={STACK}>
      {/* Stable order (by id), so switching only changes `active` and React moves nothing. */}
      {[...warm.current].sort().map((id) => <TabLayer key={id} tabId={id} active={id === tabId} />)}
    </div>
  );
}

/** Agent / terminals in the centre, and the right side panel (Browser, Changes, Files) when one is open, the
 * window is wide enough and the workspace itself is shown. */
function WorkspaceRow() {
  const panel = useSidePanel((s) => s.panel);
  const shown = useStore((s) => s.ui.view === "workspace");
  const wide = useWideWindow();
  return (
    <div className="ws-row">
      <div className="ws-main"><TabLayers /></div>
      {panel && shown && wide ? <SidePanel panel={panel} /> : null}
    </div>
  );
}

export function Workspace() {
  return <HostPortal id="workspace"><WorkspaceRow /></HostPortal>;
}

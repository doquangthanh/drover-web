import { ChatView } from "./chat/chat-view";
import { activeExtra, closeExtra } from "./workspace/extra-tabs";
// App shell: every component renders into a static element of index.html via a portal.
import { useEffect } from "react";
import { useStore } from "./core/store";
import { ModalHost } from "./overlays/modal-host";
import { ConnBanner } from "./shell/conn-banner";
import { HostPortal } from "./shell/host-portal";
import { MobileNav } from "./shell/mobile-nav";
import { Sidebar } from "./shell/sidebar";
import { StatusBar } from "./shell/status-bar";
import { ContextMenu } from "./shell/context-menu";
import { UpdateOverlay } from "./shell/update-overlay";
import { Toasts } from "./shell/toasts";
import { Topbar } from "./shell/topbar";
import { WindowResizeEdges } from "./shell/window-controls";
import { viewFor } from "./views/view-registry";
import { Workspace } from "./workspace/workspace";

/** Shows #workspace or #altview for the current view and mirrors the phone "terminal open" flag on <body>. */
function ViewSwitch() {
  const view = useStore((s) => s.ui.view);
  const paneOpen = useStore((s) => !!s.ui.mobilePane);
  const workspace = view === "workspace";
  const extra = useStore((s) => activeExtra(s.ui));
  const tabs = useStore((s) => s.ui.extraTabs);
  const spaces = useStore((s) => s.spaceById);
  useEffect(() => {
    for (const tab of tabs) if (!spaces.has(tab.spaceId)) closeExtra(tab.id);
  }, [spaces, tabs]);
  useEffect(() => {
    if (view === "browser-tab" && !extra) useStore.getState().setUi({ view: "workspace" });
  }, [view, extra]);
  const AltView = extra?.kind === "chat" ? undefined : viewFor(view);
  useEffect(() => {
    const ws = document.getElementById("workspace");
    const alt = document.getElementById("altview");
    if (ws) ws.hidden = !workspace;
    if (alt) alt.hidden = workspace;
  }, [workspace]);
  useEffect(() => { document.body.classList.toggle("pane-open", paneOpen); }, [paneOpen]);
  return (
    <>
      <Workspace />
      <HostPortal id="altview">
        {tabs.filter(t => t.kind === "chat").map(t => (
          <div key={t.id} hidden={extra?.id !== t.id} style={{ height: "100%" }}>
            <ChatView id={t.id} />
          </div>
        ))}
        {AltView ? <AltView /> : null}
      </HostPortal>
    </>
  );
}

export function App() {
  return (
    <>
      <Sidebar />
      <Topbar />
      <ViewSwitch />
      <StatusBar />
      <MobileNav />
      <Toasts />
      <WindowResizeEdges />
      <ConnBanner />
      <UpdateOverlay />
      <ModalHost />
      <ContextMenu />
    </>
  );
}

import { PanelDivider } from "./panel-divider";
// Left sidebar: one workspace tree (sidebar-workspace-tree.tsx), with the icon rail on its left.
import { useEffect } from "react";
import { WorkspaceTree } from "./sidebar-workspace-tree";
import { allActions } from "../actions/build-actions";
import { useStore } from "../core/store";
import { Icon, type IconName } from "../ui/atoms/icon";
import { useChats } from "../chat/chat-store";
import { chatActions } from "../chat/chat-actions";
import { totalNeedsYou } from "../orchestration/orch-logic";
import type { OrchSnapshot } from "../orchestration/orch-types";
import { HostPortal } from "./host-portal";

/** Icon button of the left rail; the label is its tooltip. */
function NavRow({ view, icon, label, count, onClick }: { view: string; icon: IconName; label: string; count?: number; onClick?: () => void }) {
  const on = useStore((s) => s.ui.view === view);
  return (
    <button className={"rbtn" + (on ? " on" : "")} title={label} aria-label={label} onClick={onClick ?? (() => allActions.show(view))}>
      <Icon name={icon} />
      {count ? <span className="count">{count}</span> : null}
    </button>
  );
}

function InboxRow() {
  const count = useStore((s) => s.counts.blocked || s.counts.unread);
  return <NavRow view="inbox" icon="inbox" label="Inbox" count={count} />;
}

/** As the native window: the chat open last, else the newest one, else the empty Chat screen. */
function ChatsRow() {
  const open = () => {
    const current = useStore.getState().ui.chatId;
    const chats = useChats.getState().chats;
    const id = current && chats.some((c) => c.id === current) ? current : chats[0]?.id;
    if (id) chatActions.openChat(id); else allActions.show("chat");
  };
  return <NavRow view="chat" icon="chat" label="Chats" onClick={open} />;
}

function RunsRow() {
  const snap = useStore((s) => s.raw.orch as OrchSnapshot | undefined);
  const enabled = useStore((s) => (s.raw.orchestration as { enabled?: boolean } | undefined)?.enabled === true);
  const panes = useStore((s) => s.panes);
  return <NavRow view="runs" icon="runs" label="Runs" count={enabled ? totalNeedsYou(snap ?? null, panes) : 0} />;
}

export function Sidebar() {
  const visible = useStore((s) => s.ui.sidebar);
  useEffect(() => { document.getElementById("sidebar")?.classList.toggle("collapsed", !visible); }, [visible]);
  return (
    <HostPortal id="sidebar">
      <div className="sb-row">
        <nav className="rail" aria-label="Views">
          <InboxRow />
          <ChatsRow />
          <RunsRow />
          <NavRow view="machines" icon="server" label="Machines" />
          <span className="grow" />
          <NavRow view="settings" icon="gear" label="Settings" />
        </nav>
        <div className="sb-col">
          <div className="brand">
            <span className="logo" role="img" aria-label="Drover" /><span className="name">Drover</span>
            <button className="ibtn" aria-label="Jump to a terminal" title="Jump to a terminal (Ctrl+P)" onClick={() => allActions.search()}><Icon name="search" /></button>
            <button className="ibtn" aria-label="Hide sidebar" title="Hide sidebar (Ctrl+B)" onClick={() => allActions.toggleSidebar()}><Icon name="sidebar" /></button>
          </div>
          <WorkspaceTree />
        </div>
      </div>
      <PanelDivider side="left" />
    </HostPortal>
  );
}

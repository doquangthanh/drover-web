// List agents and chats directly under their space. Worktrees are available in Changes.
import { Fragment, useMemo } from "react";
import { allActions } from "../actions/build-actions";
import { ChatRowList, sameDir } from "../chat/chat-sidebar";
import { useChats } from "../chat/chat-store";
import type { Machine, Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { Icon, type IconName } from "../ui/atoms/icon";
import { SidebarSpaceRow } from "./sidebar-space-row";
import { SidebarAgentRow } from "./sidebar-agent-row";
import type { Chat } from "../chat/chat-types";
import { machineDot } from "./shell-logic";

const NO_MACHINES: Machine[] = [];

function MachineHeader({ label, icon, status, onNew }: { label: string; icon: IconName; status: string; onNew: () => void }) {
  return (
    <div className="mach">
      <Icon name={icon} />
      <span className="grow trunc">{label}</span>
      <button className="ibtn" title="New space here" aria-label={`New space on ${label}`} onClick={onNew}><Icon name="plus" /></button>
      <span className={`dot ${machineDot(status)}`} title={status} />
    </div>
  );
}

function SpaceContents({ spaceId, chats }: { spaceId: string; chats: Chat[] }) {
  const panes = useStore(s => s.panes);
  const focused = useStore(s => s.ui.focusedPane);
  const agents = panes.filter(p => p.space_id === spaceId && p.kind !== "shell");
  if (!agents.length && !chats.length) return null;
  return (
    <div className="wtree">
      {agents.map(p => <SidebarAgentRow key={p.id} pane={p} on={p.id === focused} />)}
      <ChatRowList chats={chats} />
    </div>
  );
}

export function WorkspaceTree() {
  const local = useStore((s) => s.raw.spaces);
  const machines = useStore((s) => s.raw.machines) || NO_MACHINES;
  const selected = useStore((s) => s.ui.spaceId);
  const chats = useChats((s) => s.chats);
  // Prefer the explicit owner when several spaces share a folder.
  const { byOwner, loose } = useMemo(() => {
    const used = new Set<string>();
    const byOwner = new Map<string, typeof chats>();
    for (const chat of chats) {
      const owner = local?.find((s) => s.id === chat.space_id) ?? local?.find((s) => sameDir(chat.cwd, s.cwd));
      if (!owner) continue;
      used.add(chat.id);
      const list = byOwner.get(owner.id) ?? [];
      list.push(chat);
      byOwner.set(owner.id, list);
    }
    return { byOwner, loose: chats.filter((c) => !used.has(c.id)) };
  }, [local, chats]);
  const block = (s: Space) => (
    <Fragment key={s.id}>
      <SidebarSpaceRow space={s} on={selected === s.id} />
      <SpaceContents spaceId={s.id} chats={byOwner.get(s.id) || []} />
    </Fragment>
  );
  return (
    <div className="sb-half sb-tree">
      <div className="shead">
        <span>Spaces</span>
        <button className="ibtn" aria-label="New space" title="New space (Ctrl+Shift+N)" onClick={() => void allActions.newSpace(null)}><Icon name="plus" /></button>
      </div>
      <div className="slist">
        <MachineHeader label="This computer" icon="monitor" status="local" onNew={() => void allActions.newSpace(null)} />
        {(local || []).map(block)}
        {!local?.length ? <div className="empty-hint">Open a folder to start: press + or Ctrl+A S.</div> : null}
        {machines.map((m) => (
          <Fragment key={m.alias}>
            <MachineHeader label={m.status === "connected" ? m.alias : `${m.alias} · ${m.status}`} icon="server"
              status={m.status || ""} onNew={() => void allActions.newSpace(m.alias)} />
            {(m.snapshot?.spaces || []).map(block)}
          </Fragment>
        ))}
        <ChatRowList chats={loose} />
      </div>
    </div>
  );
}

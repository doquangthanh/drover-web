import { useAgentLabel } from "../core/agent-label";
import { useTabGestures } from "./tab-gestures";
import { orderedTabs, useTabOrder } from "../workspace/tab-order";
import { closeContextMenu, useContextMenu } from "../core/context-menu-store";
import { keysFor } from "../core/keys";
import type { HTMLAttributes } from "react";
import { activateExtra, activeExtra, closeExtra, type ExtraTab } from "../workspace/extra-tabs";
import { useChats } from "../chat/chat-store";
import { useBrowserUi } from "../browser/browser-store";
// Desktop/tablet workspace top bar: space tabs, new agent, split, view shortcuts (+ phone back/files/more buttons).
import { memo, useEffect, useMemo, useRef } from "react";
import { AddMenuButton } from "./add-menu-button";
import { allActions } from "../actions/build-actions";
import type { Pane, Tab } from "../core/protocol-types";
import { useRenaming } from "../core/inline-rename-store";
import { useStore } from "../core/store";
import { InlineNameInput } from "./inline-name-input";
import { Icon } from "../ui/atoms/icon";
import { KindIcon } from "../ui/atoms/kind-icon";
import { StateMark } from "../ui/atoms/state-mark";
import { tabStatePane } from "./shell-logic";
import { PANELS, openBeside, type PanelName } from "./side-panel-store";
import { WindowControls } from "./window-controls";
import type { IconName } from "../ui/atoms/icon";

const PANEL_ICON: Record<PanelName, IconName> = { files: "folder", changes: "branch", browser: "globe" };

const TopTab = memo(function TopTab({ tab, on, focused, marked, gestures }: { gestures: HTMLAttributes<HTMLDivElement>; tab: Tab; on: boolean; focused: Pane | undefined; marked: Pane | undefined }) {
  const label = useAgentLabel(focused, tab.name);
  const key = `tab:${tab.id}`;
  const renaming = useRenaming((s) => s.key === key);
  return (
    <div {...gestures} draggable={!renaming} data-key={key}
      onKeyDown={e => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) allActions.selectTab(tab.id);
      }} className={"tab" + (on ? " on" : "")} aria-selected={on} role="tab" tabIndex={0}
      onClick={() => allActions.selectTab(tab.id)} onDoubleClick={() => void allActions.renameTab(tab.id)}
      onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} // no browser autoscroll on middle click
      onAuxClick={(e) => { if (e.button === 1) void allActions.closeTab(tab.id); }}
      onContextMenu={(e) => { e.preventDefault(); void allActions.renameTab(tab.id); }}>
      {focused ? <KindIcon kind={focused.kind} /> : null}
      {renaming ? <InlineNameInput value={label ?? ""} onCommit={(n) => allActions.setTabName(tab.id, n)} /> : label}
      {marked ? <StateMark pane={marked} /> : null}
      <button className="x" aria-label={`Close tab ${tab.name}`}
        onClick={(e) => { e.stopPropagation(); void allActions.closeTab(tab.id); }}><Icon name="close" /></button>
    </div>
  );
});

function ContentTab({ tab, on, gestures }: { gestures: HTMLAttributes<HTMLDivElement>; tab: ExtraTab; on: boolean }) {
  const chat = useChats(s => s.chats.find(c => c.id === tab.id));
  const url = useBrowserUi(s => s.bySpace[tab.id]?.page);
  const label = chat?.name || url?.replace(/^https?:\/\//, "").split("/")[0] || tab.label;
  return (
    <div {...gestures} role="tab" aria-selected={on} className={"tab" + (on ? " on" : "")} tabIndex={0} title={label}
      onClick={() => activateExtra(tab)}
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) activateExtra(tab); }}
      onMouseDown={e => { if (e.button === 1) e.preventDefault(); }}
      onAuxClick={e => { if (e.button === 1) closeExtra(tab.id); }}>
      {tab.kind === "chat" ? <KindIcon kind="claude-chat" /> : <Icon name="globe" />}
      <span className="trunc" style={{ maxWidth: 160 }}>{label}</span>
      <button className="x" aria-label={`Close tab ${label}`} onClick={e => { e.stopPropagation(); closeExtra(tab.id); }}><Icon name="close" /></button>
    </div>
  );
}

export function TopbarTabs() {
  const extra = useStore(s => activeExtra(s.ui));
  const extraTabs = useStore(s => s.ui.extraTabs);
  const spaceId = useStore((s) => s.ui.spaceId);
  const tabId = useStore((s) => s.ui.tabId);
  const sidebar = useStore((s) => s.ui.sidebar);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const toolsOpen = useContextMenu(s => !!s.menu && s.menu.anchor === toolsButton.current);
  function toggleTools() {
    const anchor = toolsButton.current;
    if (!anchor || toolsOpen) return closeContextMenu();
    const rect = anchor.getBoundingClientRect();
    const items = PANELS.map(([id, label]) => ({
      label, icon: PANEL_ICON[id],
      hint: keysFor(id, id === "files" ? "Ctrl+Shift+E" : id === "changes" ? "Ctrl+Shift+G" : ""),
      run: () => {
        if (id === "files" || extra) allActions.show(id);
        else openBeside(id, allActions.show);
      },
    }));
    useContextMenu.setState({ menu: { anchor, x: rect.left, y: rect.bottom + 4, items } });
  }
  const allTabs = useStore((s) => s.tabs);
  const panes = useStore((s) => s.panes);
  const paneById = useStore((s) => s.paneById);
  const zoomed = useStore((s) => !!(s.ui.tabId && s.tabById.get(s.ui.tabId)?.zoomed));
  const tabs = useMemo(() => allTabs.filter((t) => t.space_id === spaceId), [allTabs, spaceId]);
  const order = useTabOrder(s => s[spaceId ?? ""]);
  const visible = orderedTabs([...tabs, ...extraTabs.filter(t => t.spaceId === spaceId)], order);
  const gestures = useTabGestures(spaceId, visible.map(t => t.id));
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reveal = () => strip.current?.querySelector(".tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    reveal();
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [extra, tabId, order]);
  useEffect(() => { // mouse wheel over the tabs scrolls them sideways when they overflow
    const bar = strip.current;
    if (!bar) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaX || bar.scrollWidth <= bar.clientWidth) return;
      bar.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    bar.addEventListener("wheel", onWheel, { passive: false });
    return () => bar.removeEventListener("wheel", onWheel);
  }, []);
  return (
    <>
      <button className="pb mobile-back mobile-only" onClick={() => { allActions.show("workspace"); allActions.mobileBack(); }} aria-label="Back"><Icon name="back" /></button>
      {/* Only the tabs scroll: the buttons on the right stay on screen however many tabs there are. */}
      <div ref={strip} className="tabs-strip" role="tablist" aria-label="Workspace tabs">
        {visible.map((t, index) => {
          if ("spaceId" in t) return <ContentTab key={t.id} tab={t} gestures={gestures(t.id, index)} on={extra?.id === t.id} />;
          const focused = (t.focused ? paneById.get(t.focused) : undefined) || panes.find((p) => p.tab_id === t.id);
          return <TopTab gestures={gestures(t.id, index)} key={t.id} tab={t} on={!extra && t.id === tabId} focused={focused} marked={tabStatePane(panes, t.id, focused)} />;
        })}
      </div>
      <AddMenuButton />
      <button className="pb desk quick-palette" aria-label="Command palette"
        title={`Command palette (${keysFor("palette", "Ctrl+Shift+P")})`} onClick={() => allActions.palette()}>
        <Icon name="keyboard" />
      </button>
      <span className="grow" />
      {zoomed && !extra ? <span className="zoomed desk">Zoomed · Ctrl+K Ctrl+M</span> : null}
      {/* As the native window: sidebar toggle, then Files / Changes (+ Browser, Design Mode) beside the agent. */}
      <button className="pb" aria-label={sidebar ? "Hide sidebar" : "Show sidebar"} title="Sidebar (Ctrl+B)"
        onClick={() => allActions.toggleSidebar()}><Icon name="sidebar" /></button>
      <button ref={toolsButton} className="pb desk" aria-label="Workspace tools" title="Files, Changes and Browser"
        aria-haspopup="menu" aria-expanded={toolsOpen} onClick={toggleTools}>
        <Icon name="folder" /> Tools <span aria-hidden="true">▾</span>
      </button>
      <button className="pb mobile-only" aria-label="Files" onClick={() => allActions.show("files")}><Icon name="folder" /></button>
      <button className="pb mobile-only" aria-label="All commands" onClick={() => allActions.palette()}><Icon name="more" /></button>
      <WindowControls />
    </>
  );
}

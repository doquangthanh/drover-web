// A group's own tab bar (replaces the top tab strip when tab groups are on): click shows a tab, drag moves it to
// another group or onto a group's right / bottom edge to split, drop on a tab puts it before that tab.
import { memo } from "react";
import { useStore } from "../core/store";
import { tabStatePane } from "../shell/shell-logic";
import { KindIcon } from "../ui/atoms/kind-icon";
import { StateMark } from "../ui/atoms/state-mark";
import { activateItem, closeItem, moveTo, newTerminalIn, splitEmpty } from "./group-actions";
import { setTabDrag, useTabDrag } from "./group-drag-store";
import { activeOf, kindOf, type GroupLeaf, type SpaceLayout } from "./group-tree";

const DOC_LABEL: Record<string, string> = { diff: "Diff", file: "File", browser: "Browser" };

const GroupTab = memo(function GroupTab({ space, group, id, index, kind, title, on }:
  { space: string; group: string; id: string; index: number; kind: string; title: string; on: boolean }) {
  const terminal = kind === "terminal";
  const dragging = useTabDrag((s) => !!s.drag);
  // Like Orca: state, then the agent kind, then the name. The state shown is the tab's most urgent pane.
  const pane = useStore((s) => {
    if (!terminal) return undefined;
    const t = s.tabById.get(id);
    const focused = (t?.focused ? s.paneById.get(t.focused) : undefined) || s.panes.find((p) => p.tab_id === id);
    return tabStatePane(s.panes, id, focused);
  });
  return (
    <div className={"tab tg-tab" + (on ? " on" : "")} role="tab" tabIndex={0} draggable title={title}
      onClick={() => activateItem(space, group, id, terminal)}
      onAuxClick={(e) => { if (e.button === 1) closeItem(space, id, terminal); }}
      onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", id); e.dataTransfer.effectAllowed = "move"; setTabDrag({ item: id, from: group }); }}
      onDragEnd={() => setTabDrag(null)}
      onDragOver={dragging ? (e) => e.preventDefault() : undefined}
      onDrop={(e) => {
        e.preventDefault();
        const d = useTabDrag.getState().drag;
        setTabDrag(null);
        if (d && d.item !== id) moveTo(space, d.item, group, index);
      }}>
      {terminal ? (pane ? <><StateMark pane={pane} /><KindIcon kind={pane.kind} /></> : null) : <span className="tg-kind">{DOC_LABEL[kind] ?? kind}</span>}
      <span className="tg-name">{title}</span>
      <button className="x" aria-label={`Close ${title}`} onClick={(e) => { e.stopPropagation(); closeItem(space, id, terminal); }}>×</button>
    </div>
  );
});

export function GroupTabBar({ space, group, layout, focused }: { space: string; group: GroupLeaf; layout: SpaceLayout; focused: boolean }) {
  const tabById = useStore((s) => s.tabById);
  const active = activeOf(group);
  return (
    <div className={"tg-bar" + (focused ? " focused" : "")} role="tablist">
      {group.tabs.map((id, i) => {
        const kind = kindOf(layout, id);
        const title = kind === "terminal" ? tabById.get(id)?.name || id : layout.items?.[id]?.title || DOC_LABEL[kind] || kind;
        return <GroupTab key={id} space={space} group={group.group} id={id} index={i} kind={kind} title={title} on={id === active} />;
      })}
      <button className="pb" aria-label="New terminal in this group" title="New terminal here" onClick={() => void newTerminalIn(space, group.group)}>+</button>
      <span className="grow" />
      <button className="pb" aria-label="Split this group" title="Split right: an empty group to open an agent, terminal or file in (/)"
        onClick={() => splitEmpty(space, group.group)}>⊞</button>
    </div>
  );
}

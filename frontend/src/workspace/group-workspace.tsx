// Tab groups (Settings > Appearance): the space's outer tree from the daemon. Each group has a tab bar and shows its
// active tab: a terminal tab with its own splits (the same layers as the plain workspace, so a hidden terminal keeps
// its size), or a diff / file / browser doc. Dividers between groups resize; drag a tab to move or split.
import { memo, useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import { allActions } from "../actions/build-actions";
import { useStore } from "../core/store";
import { dropInto, focusGroup, layoutRpc } from "./group-actions";
import { setTabDrag, useTabDrag } from "./group-drag-store";
import { activeOf, dropZone, groupList, groupOf, isGroup, kindOf, type DropZone, type GNode, type GroupLeaf, type GroupSplit, type SpaceLayout } from "./group-tree";
import { GroupTabBar } from "./group-tab-bar";
import { dragRatio } from "./layout-tree";
import { syncDesktopBrowserTabs } from "./browser-tab-view";
import { DocTabView } from "./doc-tab-view";
import { noteFront } from "./group-nav";
import { QuickOpenPanel } from "./quick-open-panel";
import { TabLayer } from "./tab-layer";

interface Ctx { space: string; layout: SpaceLayout }
const flexStyle = (flex: number | undefined) => (flex === undefined ? { flex: "1 1 0" } : { flex: `${flex} 1 0` });

const GNodeView = memo(function GNodeView({ node, path, ctx, flex }: { node: GNode; path: string; ctx: Ctx; flex?: number }) {
  return isGroup(node) ? <GroupBox group={node} ctx={ctx} flex={flex} /> : <GroupSplitBox node={node} path={path} ctx={ctx} flex={flex} />;
});

function GroupSplitBox({ node, path, ctx, flex }: { node: GroupSplit; path: string; ctx: Ctx; flex?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const startDrag = (ev: ReactPointerEvent<HTMLDivElement>) => {
    const gutter = ev.currentTarget, el = box.current;
    if (!el) return;
    gutter.setPointerCapture(ev.pointerId);
    const rect = el.getBoundingClientRect();
    const [a, , b] = Array.from(el.children) as HTMLElement[];
    let ratio = node.ratio;
    const move = (e: PointerEvent) => {
      ratio = dragRatio(node.split, rect, e.clientX, e.clientY);
      a.style.flex = `${ratio} 1 0`;
      b.style.flex = `${1 - ratio} 1 0`;
    };
    const up = () => {
      gutter.removeEventListener("pointermove", move);
      void layoutRpc("layout.set_ratio", ctx.space, { path, ratio });
    };
    gutter.addEventListener("pointermove", move);
    gutter.addEventListener("pointerup", up, { once: true });
    gutter.addEventListener("pointercancel", up, { once: true });
  };
  return (
    <div ref={box} className={`split tg-split ${node.split}`} style={flexStyle(flex)}>
      <GNodeView node={node.a} path={path + "a"} ctx={ctx} flex={node.ratio} />
      <div className="gutter" role="separator" onPointerDown={startDrag} title="Drag to resize · double-click to even out"
        onDoubleClick={() => void layoutRpc("layout.set_ratio", ctx.space, { path, ratio: 0.5 })} />
      <GNodeView node={node.b} path={path + "b"} ctx={ctx} flex={1 - node.ratio} />
    </div>
  );
}

function DropLayer({ group, ctx }: { group: GroupLeaf; ctx: Ctx }) {
  const [zone, setZone] = useState<DropZone | null>(null);
  const at = (e: DragEvent<HTMLDivElement>) => dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY);
  return (
    <div className="tg-drop" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setZone(at(e)); }}
      onDragLeave={() => setZone(null)}
      onDrop={(e) => {
        e.preventDefault();
        const d = useTabDrag.getState().drag;
        setTabDrag(null);
        setZone(null);
        if (d) dropInto(ctx.space, d.item, d.from, group, at(e));
      }}>
      {zone ? <div className={"tg-zone " + zone} /> : null}
    </div>
  );
}

function GroupBox({ group, ctx, flex }: { group: GroupLeaf; ctx: Ctx; flex?: number }) {
  const focused = ctx.layout.focused === group.group;
  const dragging = useTabDrag((s) => !!s.drag);
  const active = activeOf(group);
  const terminals = group.tabs.filter((id) => kindOf(ctx.layout, id) === "terminal");
  const doc = active && kindOf(ctx.layout, active) !== "terminal" ? ctx.layout.items?.[active] : undefined;
  return (
    <div className={"slot tg-group" + (focused ? " has-focus" : "")} style={flexStyle(flex)}
      onPointerDownCapture={() => { if (!focused) focusGroup(ctx.space, group.group); }}>
      <GroupTabBar space={ctx.space} group={group} layout={ctx.layout} focused={focused} />
      <div className="tg-body">
        {[...terminals].sort().map((id) => <TabLayer key={id} tabId={id} active={id === active} />)}
        {doc && active ? <DocTabView key={active} space={ctx.space} id={active} item={doc} /> : null}
        {group.tabs.length ? null : (
          <QuickOpenPanel space={ctx.space} group={group.group} focused={focused} canClose={groupList(ctx.layout.root).length > 1} />
        )}
        {dragging ? <DropLayer group={group} ctx={ctx} /> : null}
      </div>
    </div>
  );
}

export function GroupWorkspace({ space, layout }: { space: string; layout: SpaceLayout }) {
  const tabId = useStore((s) => s.ui.tabId);
  const latest = useRef(layout);
  latest.current = layout;
  const seenSpace = useRef<string | null>(null);
  // A terminal tab selected elsewhere (sidebar, keys, a link) is shown in its group, and that group takes the focus.
  // On entering a space (load, space switch) the UI picks a tab on its own: then the UI follows the saved layout
  // (the focused group's terminal) instead of changing it.
  useEffect(() => {
    const l = latest.current, g = groupOf(l, tabId);
    if (seenSpace.current !== space) {
      seenSpace.current = space;
      const shown = groupList(l.root).find((x) => x.group === l.focused);
      const t = shown && activeOf(shown);
      if (t && t !== tabId && kindOf(l, t) === "terminal") allActions.selectTab(t);
      return;
    }
    if (g && tabId && (activeOf(g) !== tabId || l.focused !== g.group)) void layoutRpc("layout.focus", space, { group: g.group, item: tabId });
  }, [tabId, space]);
  useEffect(() => { noteFront(space, layout); syncDesktopBrowserTabs(space, layout); }, [space, layout]);
  const ctx = { space, layout };
  return (
    <div className="tg-root">
      <GNodeView node={layout.root} path="" ctx={ctx} />
    </div>
  );
}

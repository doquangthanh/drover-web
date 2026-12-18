// One terminal tab's split layout as a layer of a stack: every layer fills the same grid cell, so a hidden tab keeps
// exactly the size it will be shown at (used by the plain workspace and by each tab group).
import { useMemo } from "react";
import { useStore } from "../core/store";
import type { Node } from "./layout-tree";
import { LayoutNode } from "./split-node";

export function TabLayer({ tabId, active }: { tabId: string; active: boolean }) {
  const tab = useStore((s) => s.tabById.get(tabId));
  const layout = tab?.layout as Node | null | undefined;
  const zoomPane = tab?.zoomed ? tab.focused : null;
  const node = useMemo<Node | null | undefined>(() => (zoomPane ? { pane: zoomPane } : layout), [zoomPane, layout]);
  if (!node) return null;
  // Every layer fills the same grid cell, so a hidden tab has exactly the size it will be shown at.
  return (
    <div className={"tab-layer" + (active ? " on" : "")} aria-hidden={!active || undefined}
      style={{ gridArea: "1 / 1", display: "flex", minWidth: 0, minHeight: 0,
        visibility: active ? "visible" : "hidden", pointerEvents: active ? "auto" : "none" }}>
      <LayoutNode node={node} path="" tabId={tabId} />
    </div>
  );
}

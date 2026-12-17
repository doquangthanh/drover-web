// "Open in tab group" items for the right-click menu of Changes and Files rows (only when tab groups are on and the
// space is on this machine).
import { useStore } from "../core/store";
import type { MenuItem } from "../core/context-menu-store";
import { tabGroupsOn } from "../core/tab-groups-pref";
import { layoutRpc } from "./group-actions";
import { openParams, safeRel } from "./doc-tabs-logic";

export function docTabMenu(spaceId: string, kind: "diff" | "file", path: string, base = ""): MenuItem[] {
  const space = useStore.getState().spaceById.get(spaceId);
  if (!tabGroupsOn() || !space || space.machine || !safeRel(path)) return [];
  const open = (split: boolean) => () => {
    void layoutRpc("layout.open", spaceId, openParams(spaceId, kind, path, base, split));
    useStore.getState().setUi({ view: "workspace", spaceId });
  };
  const what = kind === "diff" ? "diff" : "file";
  return [
    { label: `Open ${what} in tab group`, run: open(false) },
    { label: `Open ${what} in a new group on the right`, run: open(true) },
  ];
}

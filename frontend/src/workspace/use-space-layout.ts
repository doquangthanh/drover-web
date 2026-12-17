// The current space's tab groups, when they are on (Settings > Appearance) and the space is on this machine (remote
// machines' layouts are not sent in this state).
import { useMemo, useSyncExternalStore } from "react";
import { onTabGroupsChange, tabGroupsOn } from "../core/tab-groups-pref";
import { useStore } from "../core/store";
import { readSpaceLayout, type SpaceLayout } from "./group-tree";

export const useTabGroups = (): boolean => useSyncExternalStore(onTabGroupsChange, tabGroupsOn);

export function useSpaceLayout(): SpaceLayout | null {
  const on = useTabGroups();
  const spaceId = useStore((s) => s.ui.spaceId);
  const remote = useStore((s) => !!(s.ui.spaceId && s.spaceById.get(s.ui.spaceId)?.machine));
  const all = useStore((s) => (s.raw as { space_layouts?: unknown }).space_layouts);
  return useMemo(() => (on && !remote ? readSpaceLayout(all, spaceId) : null), [on, remote, all, spaceId]);
}

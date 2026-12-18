// Tab-group keys and commands: next / previous tab over all groups (or the same kind), Ctrl+Tab to the previous
// recent tab, quick open in an empty group, split into an empty group. They do nothing when tab groups are off
// (Ctrl+Tab then keeps its old meaning, next tab). The recent list is per space, in this window only.
import { getActions } from "../core/keys";
import { useStore } from "../core/store";
import { tabGroupsOn } from "../core/tab-groups-pref";
import { layoutRpc } from "./group-actions";
import { currentItem, previousRecent, pushRecent, stepTarget } from "./group-nav-logic";
import { groupList, groupOf, kindOf, readSpaceLayout, type SpaceLayout } from "./group-tree";

const recent = new Map<string, string[]>();

/** Called when the shown layout changes: remember the tab in front. */
export function noteFront(space: string, layout: SpaceLayout): void {
  const cur = currentItem(layout);
  if (cur) recent.set(space, pushRecent(recent.get(space) ?? [], cur));
}

/** The shown space's tab groups, or null when they are off / the space is remote / the daemon has none. */
function shown(): { space: string; layout: SpaceLayout } | null {
  if (!tabGroupsOn()) return null;
  const s = useStore.getState(), space = s.ui.spaceId;
  if (!space || s.spaceById.get(space)?.machine) return null;
  const layout = readSpaceLayout((s.raw as { space_layouts?: unknown }).space_layouts, space);
  return layout ? { space, layout } : null;
}

/** Bring `item` to the front: a terminal tab is selected (the group follows), a doc tab gets `layout.focus`. */
function focusItem(space: string, layout: SpaceLayout, item: string): void {
  if (kindOf(layout, item) === "terminal") { getActions().selectTab?.(item); return; }
  const g = groupOf(layout, item);
  if (!g) return;
  void layoutRpc("layout.focus", space, { group: g.group, item });
  useStore.getState().setUi({ view: "workspace" });
}

function step(delta: number, sameKind: boolean): void {
  const c = shown();
  const from = c && currentItem(c.layout);
  const to = from && stepTarget(c.layout, from, delta, sameKind);
  if (c && to) focusItem(c.space, c.layout, to);
}

/** Focus the quick-open field of an empty group (rendered by quick-open-panel.tsx). */
function focusQuick(group: string): boolean {
  const el = document.querySelector<HTMLInputElement>(`[data-quick="${CSS.escape(group)}"]`);
  el?.focus();
  return !!el;
}

export const groupNavActions = {
  nextTabAll: () => step(1, false),
  prevTabAll: () => step(-1, false),
  nextTabSame: () => step(1, true),
  prevTabSame: () => step(-1, true),
  recentTab: () => {
    const c = shown();
    if (!c) { getActions().nextTab?.(); return; }
    const cur = currentItem(c.layout);
    const alive = new Set(groupList(c.layout.root).flatMap((g) => g.tabs));
    const to = cur && previousRecent(recent.get(c.space) ?? [], cur, (id) => alive.has(id));
    if (to) focusItem(c.space, c.layout, to);
  },
  /** In an empty focused group: focus its field. Elsewhere: a new empty group to the right (its field takes focus). */
  quickOpen: () => {
    const c = shown();
    if (!c) return;
    const g = groupList(c.layout.root).find((x) => x.group === c.layout.focused);
    useStore.getState().setUi({ view: "workspace" });
    if (g && !g.tabs.length) { setTimeout(() => focusQuick(g.group), 0); return; }
    void layoutRpc("layout.split_empty", c.space, { group: c.layout.focused, direction: "right" });
  },
  /** "/" outside fields and terminals: quick open, only when the focused group is empty. */
  quickOpenKey: (): boolean => {
    const c = shown();
    const g = c && groupList(c.layout.root).find((x) => x.group === c.layout.focused);
    return !!g && !g.tabs.length && useStore.getState().ui.view === "workspace" && focusQuick(g.group);
  },
};

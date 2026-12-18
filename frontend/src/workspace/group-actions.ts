// Tab-group edits: thin wrappers over the daemon's `layout.*` RPCs (the new layout comes back in the next state).
// Terminal tabs keep their own actions (select, close with a confirm, new terminal).
import { allActions } from "../actions/build-actions";
import { conn } from "../core/connection";
import { toast } from "../core/toast-store";
import { dropAction, type DropZone, type GroupLeaf } from "./group-tree";

export function layoutRpc(method: string, space: string, params: Record<string, unknown>): Promise<unknown> {
  return conn.rpc(method, { space, ...params }).catch((e: unknown) => {
    toast("Tab groups", e instanceof Error ? e.message : String(e));
    return null;
  });
}

/** Show `item` in its group and focus that group; a terminal tab also becomes the selected tab. */
export function activateItem(space: string, group: string, item: string, terminal: boolean): void {
  void layoutRpc("layout.focus", space, { group, item });
  if (terminal) allActions.selectTab(item);
}

export function focusGroup(space: string, group: string): void {
  void layoutRpc("layout.focus", space, { group });
}

export function closeItem(space: string, item: string, terminal: boolean): void {
  if (terminal) void allActions.closeTab(item);
  else void layoutRpc("layout.close", space, { item });
}

/** A new terminal tab in `group`: the daemon puts new tabs in the focused group. */
export async function newTerminalIn(space: string, group: string): Promise<void> {
  await layoutRpc("layout.focus", space, { group });
  const r = (await layoutRpc("tab.create", space, {})) as { tab?: { id?: string } } | null;
  if (r?.tab?.id) allActions.selectTab(r.tab.id);
}

export function dropInto(space: string, item: string, from: string, onto: GroupLeaf, zone: DropZone): void {
  const a = dropAction(item, from, onto, zone);
  if (a) void layoutRpc(a.rpc, space, a.params);
}

/** An empty group made by "split" (its own button, or quick open): a new empty group to its right. */
export function splitEmpty(space: string, group: string): void {
  void layoutRpc("layout.split_empty", space, { group, direction: "right" });
}

/** Close an empty group (the daemon refuses the only group and groups that still have tabs). */
export function closeEmptyGroup(space: string, group: string): void {
  void layoutRpc("layout.close_group", space, { group });
}

/** Drop on a tab of a bar: move before that tab. */
export function moveTo(space: string, item: string, group: string, index: number): void {
  void layoutRpc("layout.move", space, { item, group, index });
}

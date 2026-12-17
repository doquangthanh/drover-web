// Tab groups (Orca-style outer tree of a space, owned by the daemon: `space_layouts` in the state, edited with the
// `layout.*` RPCs; see herd drover-core group_tree.rs). Pure helpers, tested.
//   group leaf { group, tabs: [ids], active? }     split { split: "row" | "col", ratio, a, b }
// A tab id is a Drover terminal tab, or a key of `items` (diff / file / browser doc).
export type GroupLeaf = { group: string; tabs: string[]; active?: string | null };
export type GroupSplit = { split: "row" | "col"; ratio: number; a: GNode; b: GNode };
export type GNode = GroupLeaf | GroupSplit;
export interface DocItem { kind: string; title?: string; props?: Record<string, unknown> }
export interface SpaceLayout { v?: number; root: GNode; focused: string; items?: Record<string, DocItem> }

export const isGroup = (n: GNode): n is GroupLeaf => typeof (n as GroupLeaf).group === "string";

function validNode(n: unknown, depth = 0): n is GNode {
  if (!n || typeof n !== "object" || depth > 32) return false;
  const o = n as Record<string, unknown>;
  if (typeof o.group === "string") return Array.isArray(o.tabs) && o.tabs.every((t) => typeof t === "string");
  return (o.split === "row" || o.split === "col") && typeof o.ratio === "number" && validNode(o.a, depth + 1) && validNode(o.b, depth + 1);
}

/** The space's layout from the state, or null when absent / malformed (older daemon: the old layout is used). */
export function readSpaceLayout(raw: unknown, spaceId: string | null): SpaceLayout | null {
  if (!spaceId || !raw || typeof raw !== "object") return null;
  const l = (raw as Record<string, unknown>)[spaceId] as Partial<SpaceLayout> | undefined;
  if (!l || !validNode(l.root) || typeof l.focused !== "string") return null;
  return { v: l.v, root: l.root, focused: l.focused, items: l.items && typeof l.items === "object" ? l.items : {} };
}

/** Every group, in tree order. */
export function groupList(n: GNode): GroupLeaf[] {
  return isGroup(n) ? [n] : [...groupList(n.a), ...groupList(n.b)];
}

/** The group holding `item`, or null. */
export function groupOf(l: SpaceLayout, item: string | null): GroupLeaf | null {
  return item ? groupList(l.root).find((g) => g.tabs.includes(item)) ?? null : null;
}

/** What a group shows: its active tab, else its first. */
export const activeOf = (g: GroupLeaf): string | null => (g.active && g.tabs.includes(g.active) ? g.active : g.tabs[0] ?? null);

/** "terminal" for a Drover tab, else the doc's kind. */
export const kindOf = (l: SpaceLayout, id: string): string => l.items?.[id]?.kind ?? "terminal";

export type DropZone = "center" | "right" | "down";

/** Where a dragged tab lands in a group's box: the right or bottom quarter splits, the rest moves it in. */
export function dropZone(rect: { left: number; top: number; width: number; height: number }, x: number, y: number): DropZone {
  const fx = (x - rect.left) / rect.width, fy = (y - rect.top) / rect.height;
  if (fx > 0.75 && fx - 0.75 >= fy - 0.75) return "right";
  if (fy > 0.75) return "down";
  return "center";
}

/** What a drop does, or null when it would change nothing (a group's only tab dropped on itself). */
export function dropAction(item: string, from: string, onto: GroupLeaf, zone: DropZone):
  | { rpc: "layout.move"; params: { item: string; group: string } }
  | { rpc: "layout.split"; params: { item: string; group: string; direction: "right" | "down" } }
  | null {
  if (zone === "center") return from === onto.group ? null : { rpc: "layout.move", params: { item, group: onto.group } };
  if (from === onto.group && onto.tabs.length === 1) return null;
  return { rpc: "layout.split", params: { item, group: onto.group, direction: zone } };
}

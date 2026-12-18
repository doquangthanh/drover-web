// Moving between the tabs of all groups and the "/" quick open of an empty group (pure, tested). Same rules as the
// daemon (drover-core `SpaceLayout::step`).
import { urlFromQuery } from "./browser-tab-logic";
import { activeOf, groupList, kindOf, type SpaceLayout } from "./group-tree";

/** The tab in front: the shown tab of the focused group (null when that group is empty). */
export function currentItem(l: SpaceLayout): string | null {
  const g = groupList(l.root).find((x) => x.group === l.focused);
  return g ? activeOf(g) : null;
}

/** Next (delta > 0) or previous tab in tree order over all groups, wrapping; `sameKind` skips other kinds.
 * Null when there is nowhere else to go. */
export function stepTarget(l: SpaceLayout, from: string, delta: number, sameKind: boolean): string | null {
  const kind = kindOf(l, from);
  const order = groupList(l.root).flatMap((g) => g.tabs).filter((id) => !sameKind || kindOf(l, id) === kind);
  const at = order.indexOf(from);
  if (at < 0 || order.length < 2) return null;
  return order[(((at + delta) % order.length) + order.length) % order.length];
}

export const MRU_CAP = 20;

/** Most recent tabs of a space, the one in front first. */
export function pushRecent(list: string[], item: string): string[] {
  return list[0] === item ? list : [item, ...list.filter((i) => i !== item)].slice(0, MRU_CAP);
}

/** The most recent tab other than `current` that still exists. */
export function previousRecent(list: string[], current: string, alive: (id: string) => boolean): string | null {
  return list.find((i) => i !== current && alive(i)) ?? null;
}

export interface QuickAgent { tab: string; name: string; kind: string; detail: string }
export type QuickItem = { type: "agent"; tab: string } | { type: "terminal" } | { type: "file"; path: string } | { type: "url"; url: string };
export interface QuickRow { item: QuickItem; label: string; detail: string }

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Rows in order: "Open <url>" when the text clearly is an address, matching agents, "New terminal" (when it
 * matches), then the files as the daemon ranked them. */
export function quickRows(agents: QuickAgent[], files: string[], query: string): QuickRow[] {
  const q = fold(query.trim());
  const has = (hay: string) => !q || fold(hay).includes(q);
  const url = urlFromQuery(query);
  const out: QuickRow[] = url ? [{ item: { type: "url", url }, label: `Open ${url}`, detail: "browser tab" }] : [];
  out.push(...agents.filter((a) => has(`${a.name} ${a.kind} ${a.detail}`))
    .map((a): QuickRow => ({ item: { type: "agent", tab: a.tab }, label: a.name, detail: `${a.kind} · ${a.detail}` })));
  if (has("new terminal")) out.push({ item: { type: "terminal" }, label: "New terminal", detail: "shell in this group" });
  for (const f of files) {
    const cut = f.lastIndexOf("/");
    out.push({ item: { type: "file", path: f }, label: f.slice(cut + 1), detail: cut < 0 ? "file" : f.slice(0, cut) });
  }
  return out;
}

/** Agents of the space whose tab is not in `group` yet: one per tab (its first non-shell pane). */
export function quickAgents(panes: { tab_id?: string | null; space_id?: string | null; kind?: string; name?: string; cwd?: string }[],
  space: string, here: string[]): QuickAgent[] {
  const out: QuickAgent[] = [];
  for (const p of panes) {
    if (p.space_id !== space || !p.tab_id || p.kind === "shell" || here.includes(p.tab_id) || out.some((a) => a.tab === p.tab_id)) continue;
    out.push({ tab: p.tab_id, name: p.name || p.kind || "agent", kind: p.kind || "agent", detail: (p.cwd || "").split("/").slice(-2).join("/") });
  }
  return out;
}

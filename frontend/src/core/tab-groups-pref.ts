// Tab groups on or off (Settings > Appearance), kept per device like the theme. On by default, as in the native
// window (`[desktop_ui] tab_groups`, default true); the daemon keeps the groups either way.
const KEY = "drover-tab-groups";
const listeners = new Set<() => void>();

export function tabGroupsOn(): boolean {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
}

export function onTabGroupsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function setTabGroups(on: boolean): void {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private mode */ }
  listeners.forEach((fn) => fn());
}

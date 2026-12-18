import { lockAgentLabel } from "../core/agent-label";
import { moveTab, orderedTabs, useTabOrder } from "../workspace/tab-order";
import { activateExtra, activeExtra, closeExtra } from "../workspace/extra-tabs";
import { useStore } from "../core/store";
// Tab and space actions: select, create, close, rename, cycle.
import { confirmBox, promptText } from "../overlays/modal-dialogs";
import { pane, panesOf, rpc, rpcQuiet, setUi, space, state, tab, tabsOf, ui, withMachine } from "./action-helpers";
import { renameInPlace, useRenaming } from "../core/inline-rename-store";
import { hooks } from "./feature-hooks";
import { focusPane } from "./pane-actions";

function selectSpace(spaceId: string): void {
  const t = tabsOf(spaceId)[0];
  setUi({ spaceId, tabId: t ? t.id : null, focusedPane: t?.focused || null, view: "workspace" });
}

function selectTab(tabId: string): void {
  const extra = ui().extraTabs.find(t => t.id === tabId);
  if (extra) return activateExtra(extra);
  const t = tab(tabId);
  if (!t) return;
  setUi({ tabId, mobilePane: t.focused ?? null, spaceId: t.space_id, focusedPane: t.focused || null, view: "workspace" });
  setTimeout(() => { if (!useRenaming.getState().key) hooks.focusTerminal(ui().focusedPane); }, 30);
}

// All creation entry points share this guard. A fast daemon can reply between clicks.
const creatingSpaces = new Set<string>();

/** Like herdr: no pickers. A fresh space with a shell in the folder the focused pane is in (else home);
 *  running claude/codex/... there makes it an agent. */
async function newSpace(target?: string | null | object): Promise<void> {
  // Palette and shortcut dispatchers pass an options object for local actions.
  const machine = typeof target === "string" ? target : "";
  if (creatingSpaces.has(machine)) return;
  creatingSpaces.add(machine);
  const from = ui().focusedPane;
  const local = !machine && from && !space(pane(from)?.space_id || "")?.machine;
  const r = await rpcQuiet("space.create", machine ? { new: true, machine } : local ? { new: true, from } : { new: true });
  if (!r) {
    creatingSpaces.delete(machine);
    return;
  }
  setTimeout(() => creatingSpaces.delete(machine), 350);
  focusCreated(r.pane.id);
}

// The RPC response can arrive before the state snapshot containing the new pane.
function focusCreated(id: string) {
  if (pane(id)) return focusPane(id);
  const stop = useStore.subscribe(s => {
    if (!s.paneById.has(id)) return;
    stop();
    clearTimeout(timer);
    focusPane(id);
  });
  const timer = setTimeout(stop, 5000);
}

async function startCommand(command: string) {
  const s = space(ui().spaceId);
  if (!s && !command) return newSpace(null);
  const result = s
    ? await rpcQuiet("tab.create", withMachine({ space: s.id, command }, s))
    : await rpcQuiet("space.create", { new: true, command });
  if (result) focusCreated(result.pane.id);
}

function newTab(): void { void startCommand(""); }

async function closeSpace(spaceId?: unknown): Promise<void> {
  const s = space(typeof spaceId === "string" ? spaceId : ui().spaceId);
  if (!s) return;
  const count = panesOf(s.id).filter((p) => p.state !== "exited").length;
  const detail = count ? `${count} agent${count > 1 ? "s" : ""} running in it will stop. The folder itself is not touched.`
    : "The folder itself is not touched.";
  if (!(await confirmBox(`Close ${s.name}?`, detail, "Close", true))) return;
  rpc("space.remove", { space: s.id }).then(() => {
    if (ui().spaceId === s.id) setUi({ spaceId: null, tabId: null, focusedPane: null });
  }).catch(() => {});
}

async function renameSpace(spaceId: string): Promise<void> {
  const s = space(spaceId);
  if (!s) return;
  if (renameInPlace(`space:${s.id}`, "#sidebar")) return;
  const name = await promptText("Rename space", s.name);
  if (name) rpcQuiet("space.rename", withMachine({ space: s.id, name }, s));
}

async function closeTab(tabId: string): Promise<void> {
  const t = tab(tabId);
  if (!t || !(await confirmBox(`Close tab ${t.name}?`, "Every agent in this tab stops.", "Close", true))) return;
  rpcQuiet("tab.close", { tab: tabId });
}

async function saveName(id: string, name: string) {
  const target = pane(tab(id)?.focused);
  const result = await rpc("tab.rename", { tab: id, name }).then(() => true, () => false);
  if (result) lockAgentLabel(target, name);
}

async function renameTab(tabId: string): Promise<void> {
  const t = tab(tabId);
  if (!t) return;
  if (renameInPlace(`tab:${t.id}`, "#topbar")) return;
  const name = await promptText("Rename tab", t.name);
  if (name) await saveName(tabId, name);
}

function currentTabs() {
  const { spaceId, extraTabs } = ui();
  return orderedTabs([...tabsOf(spaceId), ...extraTabs.filter(t => t.spaceId === spaceId)], useTabOrder.getState()[spaceId ?? ""]);
}

function shiftTab(delta: number) {
  const spaceId = ui().spaceId;
  const id = activeExtra(ui())?.id ?? ui().tabId;
  if (!spaceId || !id) return;
  const ids = currentTabs().map(t => t.id);
  moveTab(spaceId, ids, id, ids.indexOf(id) + delta);
}

function cycleTab(delta = 1): void {
  const tabs = currentTabs();
  const i = tabs.findIndex((t) => t.id === (activeExtra(ui())?.id ?? ui().tabId));
  if (tabs.length) selectTab(tabs[(i + delta + tabs.length) % tabs.length].id);
}

function switchSpace(): void {
  const spaces = state().spaces;
  const i = spaces.findIndex((x) => x.id === ui().spaceId);
  if (spaces.length) selectSpace(spaces[(i + 1) % spaces.length].id);
}

export const tabSpaceActions = {
  setSpaceName: (spaceId: string, name: string) => { const s = space(spaceId); if (s) rpcQuiet("space.rename", withMachine({ space: s.id, name }, s)); },
  setTabName: saveName,
  selectSpace, selectTab, newSpace, newTab, startCommand, closeSpace, closeTab, renameTab, renameSpace, switchSpace,
  moveTabLeft: () => shiftTab(-1),
  moveTabRight: () => shiftTab(1),
  nextTab: () => cycleTab(1),
  prevTab: () => cycleTab(-1),
  closeCurrentTab: () => {
    const extra = activeExtra(ui());
    if (extra) return closeExtra(extra.id);
    const id = ui().tabId;
    if (id && ui().view === "workspace") void closeTab(id);
  },
  gotoTab: ({ key }: { key: string }) => { const t = currentTabs()[Number(key) - 1]; if (t) selectTab(t.id); },
};

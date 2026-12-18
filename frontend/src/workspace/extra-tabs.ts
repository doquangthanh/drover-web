// Chat and browser tabs belong to the UI. The daemon owns terminal tabs and keeps their sessions alive.
import { useStore, type UiState } from "../core/store";
import { closePage } from "../browser/close-page";
import { useBrowserUi } from "../browser/browser-store";

export type ExtraTab = { id: string; spaceId: string; kind: "chat" | "browser"; label: string };
let serial = 0;

export function activeExtra(ui: UiState) {
  const id = ui.view === "chat" ? ui.chatId : ui.view === "browser-tab" ? ui.browserTabId : null;
  return id ? ui.extraTabs.find(t => t.id === id && t.spaceId === ui.spaceId) : undefined;
}

export function activateExtra(tab: ExtraTab) {
  const { ui, tabs, setUi } = useStore.getState();
  const base = tabs.find(t => t.space_id === tab.spaceId && t.id === ui.tabId) ?? tabs.find(t => t.space_id === tab.spaceId);
  setUi({
    extraTabs: ui.extraTabs.some(t => t.id === tab.id) ? ui.extraTabs : [...ui.extraTabs, tab],
    spaceId: tab.spaceId, tabId: base?.id ?? null, focusedPane: base?.focused ?? null, mobilePane: null,
    ...(tab.kind === "chat" ? { view: "chat", chatId: tab.id } : { view: "browser-tab", browserTabId: tab.id }),
  });
}

export function newBrowserTab() {
  const { spaceId } = useStore.getState().ui;
  if (spaceId) activateExtra({ id: `browser-${++serial}`, kind: "browser", spaceId, label: "Browser" });
}

export function closeExtra(id: string) {
  const { ui, setUi } = useStore.getState();
  const tab = ui.extraTabs.find(t => t.id === id);
  if (!tab) return;
  if (tab.kind === "browser") {
    closePage(id);
    const bySpace = { ...useBrowserUi.getState().bySpace };
    delete bySpace[id];
    useBrowserUi.setState({ bySpace });
  }
  const active = tab.kind === "chat" ? ui.view === "chat" && ui.chatId === id : ui.view === "browser-tab" && ui.browserTabId === id;
  const extraTabs = ui.extraTabs.filter(t => t.id !== id);
  setUi({ extraTabs, ...(ui.chatId === id && { chatId: null }), ...(ui.browserTabId === id && { browserTabId: null }) });
  if (active) {
    const next = extraTabs.slice().reverse().find(t => t.spaceId === ui.spaceId);
    if (next) activateExtra(next);
    else setUi({ view: "workspace", mobilePane: ui.focusedPane });
  }
}

// Browser view actions: open a page (desktop window: a real page; browser/phone: a dev server through the daemon
// proxy), reload, close, send a Design Mode pick to an agent.
import { conn } from "../core/connection";
import type { Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { toast } from "../core/toast-store";
import { asPaste, pickAgentPane } from "../files/send-to-agent-logic";
import { focusTerminal, sendToPane } from "../terminals/terminal-registry";
import { displayPageUrl, displayUrl, parseAddress, parseDesktopAddress, pathFromHref, type Proxy } from "./browser-logic";
import { getBrowserUi, patchBrowserUi } from "./browser-store";
import { compactPick, formatPick } from "./design-pick-logic";
import { desktopBrowser } from "./desktop-bridge";
import { ensureDesktopEvents } from "./desktop-page-events";

/** Show `input` (`3000`, `localhost:5173/x`; any http(s) address in the desktop window). The daemon (or the
 * desktop window) checks the address again. */
export async function openAddress(spaceId: string, input: string, followed = false): Promise<void> {
  const desktop = desktopBrowser();
  if (desktop) {
    const url = parseDesktopAddress(input);
    if (!url) { patchBrowserUi(spaceId, { error: "Type a port (5173), localhost:PORT/path or an http(s) address." }); return; }
    ensureDesktopEvents();
    patchBrowserUi(spaceId, { page: url, address: displayPageUrl(url), followed, ready: false, design: false, pick: null, error: null });
    if (!(await desktop.open(spaceId, url))) patchBrowserUi(spaceId, { page: null, error: "The window refused this address." });
    return;
  }
  if (!parseAddress(input)) {
    patchBrowserUi(spaceId, { error: "Only dev servers on this machine: type a port (3000) or localhost:PORT/path." });
    return;
  }
  try {
    const proxy = await conn.rpc<Proxy>("browser.open", { url: input.trim() });
    patchBrowserUi(spaceId, {
      proxy, path: proxy.path, address: displayUrl(proxy.target_port, proxy.path), loadKey: getBrowserUi(spaceId).loadKey + 1, followed,
      ready: false, design: false, pick: null, error: null,
    });
  } catch (e) {
    patchBrowserUi(spaceId, { error: (e as Error).message });
  }
}

/** Load the current page again (re-opening the proxy, which may have stopped after 30 idle minutes). */
export function reloadPage(spaceId: string): void {
  const ui = getBrowserUi(spaceId);
  if (ui.page) { void desktopBrowser()?.nav(spaceId, "reload"); return; }
  if (ui.proxy) void openAddress(spaceId, displayUrl(ui.proxy.target_port, ui.path));
}

export { closePage } from "./close-page";

/** Paste the picked element (and the user's note) into the agent's prompt, without pressing Enter. `to`: that pane
 * (the agent beside the page), else the focused agent of the space. `key`: the page (space id or worktree key). With `to`, the agent's terminal takes the
 * keyboard, so the user types the request right after it. */
export function sendPick(space: Space, to?: string, key: string = space.id): void {
  const ui = getBrowserUi(key);
  if (!ui.pick || (!ui.proxy && !ui.page)) return;
  const s = useStore.getState();
  const pane = (to ? s.paneById.get(to) : undefined) ?? pickAgentPane(s.panes, space.id, s.ui.focusedPane);
  if (!pane) { toast("No agent in this space", "Run claude, codex… in a terminal first."); return; }
  const where = ui.proxy ? displayUrl(ui.proxy.target_port, pathFromHref(ui.pick.url, ui.proxy.port) ?? ui.path)
    : displayPageUrl(ui.pick.url);
  const pick = ui.pick, note = ui.note, extras = ui.extras, include = ui.include;
  const full = formatPick(pick, where, note, extras, include);
  // The full block goes to a file the agent reads; the prompt gets one line. A remote agent cannot read this
  // machine's files, and an older daemon has no browser.save_pick: those get the full block.
  const saved = pane.machine ? Promise.resolve(null)
    : conn.rpc<{ path?: string }>("browser.save_pick", { text: full }).then((r) => r?.path ?? null).catch(() => null);
  void saved.then((path) => {
    sendToPane(pane.id, asPaste(path ? compactPick(pick, where, path, note, extras, include) : full));
    if (to) focusTerminal(pane.id);
  });
  toast(`${to ? "Added to" : "Sent to"} ${pane.name || pane.title || pane.kind || "agent"}`, `<${ui.pick.name}> on ${where}`);
  patchBrowserUi(key, { pick: null, extras: null, note: "" });
}

// `dr browser …` from an agent reaches the UI as a `browser_agent` event (herd: methods/browser_agent.rs). Only the
// Electron window has real pages, so only it answers (`browser.agent_reply`); a normal browser stays silent and the
// daemon times out with a message. `open` goes through the Browser view's own open, so the user sees the same page.
import { conn } from "../core/connection";
import { toast } from "../core/toast-store";
import { getActions } from "../core/keys";
import { useStore } from "../core/store";
import { openPanel, panelFits, useSidePanel } from "../shell/side-panel-store";
import { openAddress } from "./browser-actions";
import { parseDesktopAddress } from "./browser-logic";
import { desktopBrowser } from "./desktop-bridge";

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** The space's Browser page is on screen: the Browser view of that space, or the side panel beside its workspace. */
function pageShown(space: string): boolean {
  const { ui } = useStore.getState();
  if (ui.spaceId !== space) return false;
  return ui.view === "browser" || (ui.view === "workspace" && useSidePanel.getState().panel === "browser" && panelFits());
}

/** Show the space's Browser beside the agent (like Claude Code Desktop's preview), or as the page on a narrow window.
 * Never switches the user to another space: false then. */
async function showPage(space: string): Promise<boolean> {
  if (pageShown(space)) return true;
  if (useStore.getState().ui.spaceId !== space) return false;
  if (panelFits()) { openPanel("browser"); useStore.getState().setUi({ view: "workspace" }); } else getActions().show?.("browser");
  await pause(700); // the frame mounts and places the page
  return pageShown(space);
}

interface AgentEvent { id?: unknown; space?: unknown; action?: unknown; args?: unknown }
type Answer = { text?: string; path?: string; error?: string } | null;

export async function onBrowserAgent(raw: unknown): Promise<void> {
  const desktop = desktopBrowser();
  const e = (raw ?? {}) as AgentEvent;
  if (!desktop?.agent || typeof e.id !== "string" || typeof e.space !== "string" || typeof e.action !== "string") return;
  const args = (e.args && typeof e.args === "object" ? e.args : {}) as Record<string, unknown>;
  let answer: Answer;
  try {
    if (e.action === "open") {
      const url = parseDesktopAddress(String(args.url ?? ""));
      if (!url) throw new Error("give an http(s) address or a port, e.g. dr browser open localhost:5173");
      await openAddress(e.space, url);
      const shown = await showPage(e.space);
      answer = await desktop.agent(e.space, "wait", { timeout: args.timeout });
      if (!shown) toast("An agent opened a page in another space", url);
    } else if (e.action === "screenshot") {
      if (!(await showPage(e.space))) throw new Error("the page cannot be captured: its space is not the one shown in Drover. dom, console, click and type work anyway");
      answer = await desktop.agent(e.space, e.action, args);
    } else {
      answer = await desktop.agent(e.space, e.action, args);
    }
  } catch (err) {
    answer = { error: (err as Error).message };
  }
  const params = answer?.error ? { id: e.id, error: answer.error } : { id: e.id, result: answer ?? { text: "" } };
  conn.rpc("browser.agent_reply", params).catch(() => {});
}

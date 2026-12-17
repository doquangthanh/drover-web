// Follow the dev servers the space's terminals start (an agent running `npm run dev`, a person typing it): while the
// Browser view is shown, its page opens a server as soon as it prints its URL, follows that terminal to a new port,
// reloads when it prints the URL again (a restart), and moves to another terminal that starts a server. A page the
// user opened by typing an address is never replaced. Rules: `planFollow` (dev-server-logic.ts).
import { useEffect } from "react";
import { conn } from "../core/connection";
import { useStore } from "../core/store";
import { sortedPanesOf } from "../shell/shell-logic";
import { openAddress, reloadPage } from "./browser-actions";
import { getBrowserUi, patchBrowserUi, type BrowserUi } from "./browser-store";
import { inWorktree } from "./worktree-browser-logic";
import { followStep, paneServers, planFollow, unwrapLines, type PaneServers, type PaneStep } from "./dev-server-logic";

/** The Drover server's own port: never a dev server to show. */
export const ownPorts = (): number[] => [Number(location.port) || (location.protocol === "https:" ? 443 : 80)];

/** The page shows this server already (same port; the path may have moved on). */
export function showsPort(ui: BrowserUi, port: number): boolean {
  if (ui.proxy) return ui.proxy.target_port === port;
  if (!ui.page) return false;
  try { return Number(new URL(ui.page).port) === port; } catch { return false; }
}

/** A pane's last lines from the daemon (`pane.read`), lines cut at the pane width joined back. Works for tabs this
 * window never showed. */
export async function paneTail(paneId: string, cols?: number, n = 200): Promise<string[]> {
  try {
    const r = await conn.rpc<{ text?: string } | string>("pane.read", { pane: paneId, lines: n });
    return unwrapLines(typeof r === "string" ? r : r?.text ?? "", cols);
  } catch { return []; }
}

/** `key`: the page to drive; with `worktree`, only terminals running inside that worktree are followed. */
export function useDevServerFollow(spaceId: string, key: string = spaceId, worktree: string | null = null): void {
  useEffect(() => {
    const seen = new Map<string, PaneServers>();
    let first = true, busy = false, dead = false;
    const tick = async () => {
      if (busy) return;
      const s = useStore.getState();
      if (s.spaceById.get(spaceId)?.machine) return; // a remote machine's servers are not on this one
      busy = true;
      const steps: PaneStep[] = [];
      for (const p of sortedPanesOf(s.panes, spaceId).filter((x) => x.state !== "exited" && (!worktree || inWorktree(x.cwd, worktree)))) {
        const now = paneServers(await paneTail(p.id, p.cols), ownPorts());
        steps.push({ pane: p.id, last: now.last, ...followStep(seen.get(p.id), now) });
        seen.set(p.id, now);
      }
      busy = false;
      if (dead) return;
      const ui = getBrowserUi(key);
      if (!ui.page && !ui.proxy && ui.address.trim()) return; // do not replace an unfinished address or search
      const act = planFollow({ first, empty: !ui.page && !ui.proxy, followed: ui.followed, followPane: ui.followPane }, steps);
      first = false;
      if (act && "open" in act) {
        patchBrowserUi(key, { followPane: act.pane });
        if (!showsPort(ui, Number(new URL(act.open).port))) void openAddress(key, act.open, true);
      } else if (act) reloadPage(key);
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 1500);
    return () => { dead = true; window.clearInterval(timer); };
  }, [spaceId, key, worktree]);
}

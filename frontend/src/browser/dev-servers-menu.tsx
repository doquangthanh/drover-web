// "Dev servers" in the Browser bar: servers seen in the space's terminals (open one), and the configurations of
// `.claude/launch.json` (Claude Code Desktop's format) and package.json scripts (start one in a new terminal tab
// named after it; Stop closes that tab).
import { conn } from "../core/connection";
import { openContextMenu, type MenuItem } from "../core/context-menu-store";
import type { Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { toast } from "../core/toast-store";
import { sortedPanesOf } from "../shell/shell-logic";
import { openAddress } from "./browser-actions";
import { patchBrowserUi } from "./browser-store";
import { launchConfigs, packageScripts, parseJsonc, runningTabOf, serverUrls, type DevConfig } from "./dev-server-logic";
import { ownPorts, paneTail } from "./dev-server-watch";

const readText = (space: string, path: string) => conn.rpc<{ text?: string }>("files.read", { space, path })
  .then((r) => r?.text ?? null).catch(() => null);

async function configsOf(space: string): Promise<DevConfig[]> {
  const [launch, pkg, root] = await Promise.all([
    readText(space, ".claude/launch.json"), readText(space, "package.json"),
    conn.rpc<{ entries?: { name: string }[] }>("files.list", { space, path: "" }).then((r) => (r?.entries ?? []).map((e) => e.name)).catch(() => [] as string[]),
  ]);
  return [...(launch ? launchConfigs(parseJsonc(launch)) : []), ...(pkg ? packageScripts(parseJsonc(pkg), root) : [])];
}

export async function openDevServersMenu(e: { clientX: number; clientY: number; preventDefault(): void; stopPropagation(): void }, space: Space, key: string = space.id): Promise<void> {
  const at = { clientX: e.clientX, clientY: e.clientY, preventDefault: () => {}, stopPropagation: () => {} };
  e.preventDefault();
  e.stopPropagation();
  const s = useStore.getState();
  const panes = sortedPanesOf(s.panes, space.id);
  const tails = await Promise.all(panes.filter((p) => p.state !== "exited").map((p) => paneTail(p.id, p.cols)));
  const seen = [...new Set(tails.flatMap((lines) => serverUrls(lines, ownPorts()).map((x) => x.url)))].reverse();
  const tabs = s.tabs.filter((t) => t.space_id === space.id);
  const items: MenuItem[] = seen.slice(0, 8).map((url) => ({ label: `Open ${url}`, hint: "seen in a terminal", run: () => void openAddress(key, url, true) }));
  for (const c of await configsOf(space.id)) {
    const running = runningTabOf(c, tabs, panes);
    items.push(running
      ? { label: `Stop ${c.name}`, hint: c.source, danger: true, run: () => void conn.rpc("tab.close", { tab: running }).catch(() => {}) }
      : { label: `Start ${c.name}`, hint: c.source, run: () => {
        conn.rpc<{ pane?: { id?: string } }>("tab.create", { space: space.id, command: c.command, name: c.name })
          .then((r) => { // the page follows this terminal: it opens the server once it prints its address
            patchBrowserUi(key, { followed: true, followPane: r?.pane?.id ?? null });
            toast(`Starting ${c.name}`, "The page opens when the server prints its address.");
          })
          .catch((err: Error) => toast("Could not start", err.message));
      } });
  }
  if (!items.length) items.push({ label: "No dev server yet: run one in a terminal, or add .claude/launch.json", run: () => {} });
  openContextMenu(at, items);
}

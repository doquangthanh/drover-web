// Dev servers for the Browser (Design) pane (pure, tested): the URLs servers print in terminals, the
// configurations of `.claude/launch.json` (the Claude Code Desktop format) and package.json scripts, and the shell
// command that starts one in a terminal tab.

/** A server announcement: an http(s) URL on this machine with a port. `0.0.0.0` / `[::]` mean "all interfaces",
 * shown as localhost. */
const URL_RE = /\bhttps?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{2,5})(\/[^\s'"`<>)\]]*)?/gi;
/** Lines a person or an agent typed (a request, not a server saying where it listens). */
const NOT_A_SERVER = /\b(curl|wget|httpie|xdg-open)\b|^\s*(\$|>|❯)?\s*(open|http)\s/i;

/** Words servers print next to their address (Vite "Local:", Next "ready", Rails "Listening on", Flask "Running on",
 * Django "Starting development server", python "Serving HTTP"). A URL in other text (an agent's answer, an error
 * line, a pasted pick) is not a server announcement. */
const ANNOUNCE = /\b(local|network|listening|running|ready|serving|started|starting|available|server|app)\b|➜/i;

export interface SeenServer { url: string; port: number }

/** Server URLs printed in `lines` (oldest first), excluding `skip` ports (the Drover server itself). */
export function serverUrls(lines: string[], skip: number[] = []): SeenServer[] {
  const out: SeenServer[] = [];
  for (const line of lines) {
    if (NOT_A_SERVER.test(line) || !ANNOUNCE.test(line)) continue;
    for (const m of line.matchAll(URL_RE)) {
      const port = Number(m[2]);
      if (!(port > 0 && port < 65536) || skip.includes(port)) continue;
      const host = /^(0\.0\.0\.0|\[::\])$/.test(m[1]) ? "localhost" : m[1].toLowerCase();
      out.push({ url: `http://${host}:${port}${(m[3] || "/").replace(/[.,;:]+$/, "")}`, port });
    }
  }
  return out;
}

/** What one terminal says about servers: the newest URL and how many times any server URL was printed. */
export interface PaneServers { last: string | null; count: number }
export function paneServers(lines: string[], skip: number[] = []): PaneServers {
  const all = serverUrls(lines, skip);
  return { last: all.length ? all[all.length - 1].url : null, count: all.length };
}

/** What the pane should do after a terminal changed: open a new URL, reload (same URL printed again), or nothing. */
export function followStep(prev: PaneServers | undefined, now: PaneServers): { open?: string; reload?: boolean } {
  if (!now.last) return {};
  if (!prev || prev.last !== now.last) return { open: now.last };
  return now.count > prev.count ? { reload: true } : {};
}

/** `pane.read` text is cut at the pane's width: a line exactly `cols` long goes on in the next line. Joined back,
 * so a URL split across two lines is found. */
export function unwrapLines(text: string, cols: number | undefined): string[] {
  const raw = text.split("\n");
  if (!cols || cols < 10) return raw;
  const out: string[] = [];
  let cur = "";
  for (const line of raw) {
    cur += line;
    if (line.length < cols) { out.push(cur); cur = ""; }
  }
  if (cur) out.push(cur);
  return out;
}

export interface PaneStep { pane: string; last: string | null; open?: string; reload?: boolean }
export interface FollowState { first: boolean; empty: boolean; followed: boolean; followPane: string | null }
export type FollowAction = { open: string; pane: string } | { reload: true } | null;

/** One step of following dev servers. The page follows ONE pane (the server it shows): its new port is opened, its
 * restart reloads. Another pane takes the page only when it starts a server now (a new pane, a new URL, or the URL
 * printed again), never on the first look. An empty page takes the newest server it can find. A page the user opened
 * by hand (`followed` false and not empty) is left alone. */
export function planFollow(s: FollowState, steps: PaneStep[]): FollowAction {
  if (!s.empty && !s.followed) return null;
  if (s.first) {
    const any = [...steps].reverse().find((x) => x.last);
    return s.empty && any?.last ? { open: any.last, pane: any.pane } : null;
  }
  const mine = steps.find((x) => x.pane === s.followPane);
  if (mine?.open) return { open: mine.open, pane: mine.pane };
  const other = [...steps].reverse().find((x) => x.pane !== s.followPane && (x.open || x.reload) && x.last);
  if (other?.last) return { open: other.last, pane: other.pane };
  if (mine?.reload) return { reload: true };
  return null;
}

/** JSON with // and /* comments and trailing commas (launch.json allows them), parsed; null when invalid. */
export function parseJsonc(text: string): unknown {
  let out = "", inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (inStr) {
      out += c;
      if (c === "\\") { out += n ?? ""; i++; } else if (c === '"') inStr = false;
    } else if (c === '"') { inStr = true; out += c; }
    else if (c === "/" && n === "/") { while (i < text.length && text[i] !== "\n") i++; out += "\n"; }
    else if (c === "/" && n === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i++; }
    else out += c;
  }
  try { return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1")); } catch { return null; }
}

export interface DevConfig { name: string; command: string; port: number | null; source: "launch.json" | "package.json" }

const str = (v: unknown) => (typeof v === "string" ? v : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
/** POSIX shell quoting: plain words stay, the rest goes in single quotes. */
export const shq = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
const envName = (k: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k);

/** `configurations` of `.claude/launch.json` as terminal commands. A config without a program to run is skipped. */
export function launchConfigs(json: unknown): DevConfig[] {
  const list = (json as { configurations?: unknown })?.configurations;
  if (!Array.isArray(list)) return [];
  const out: DevConfig[] = [];
  for (const c of list.slice(0, 20)) {
    if (!c || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    const exe = str(o.runtimeExecutable) || (str(o.program) ? "node" : "");
    if (!exe) continue;
    const args = str(o.runtimeExecutable) ? strs(o.runtimeArgs) : [str(o.program), ...strs(o.args)];
    const env = o.env && typeof o.env === "object" ? Object.entries(o.env as Record<string, unknown>)
      .filter(([k, v]) => envName(k) && typeof v === "string").map(([k, v]) => `${k}=${shq(v as string)}`) : [];
    const cwd = str(o.cwd);
    const run = [...env, shq(exe), ...args.map(shq)].join(" ");
    const port = typeof o.port === "number" && Number.isInteger(o.port) ? o.port : null;
    out.push({ name: str(o.name).slice(0, 60) || exe, command: (cwd && cwd !== "." ? `cd ${shq(cwd)} && ` : "") + run, port, source: "launch.json" });
  }
  return out;
}

const SCRIPTS = ["dev", "start", "serve", "preview"];

/** dev / start / serve / preview scripts of package.json, run with the package manager its lock file names. */
export function packageScripts(json: unknown, files: string[]): DevConfig[] {
  const scripts = (json as { scripts?: Record<string, unknown> })?.scripts;
  if (!scripts || typeof scripts !== "object") return [];
  const pm = files.includes("pnpm-lock.yaml") ? "pnpm" : files.includes("yarn.lock") ? "yarn"
    : files.includes("bun.lockb") || files.includes("bun.lock") ? "bun" : "npm";
  return SCRIPTS.filter((s) => typeof scripts[s] === "string")
    .map((s) => ({ name: `${pm} ${s}`, command: pm === "npm" ? `npm run ${s}` : `${pm} ${s}`, port: null, source: "package.json" as const }));
}

/** Tab where a config runs now: a live pane started with its command, else a tab named after it. */
export function runningTabOf(c: DevConfig, tabs: { id: string; name?: string }[],
  panes: { command?: string; tab_id?: string; state: string }[]): string | null {
  const live = panes.find((p) => p.state !== "exited" && p.command === c.command && p.tab_id && tabs.some((t) => t.id === p.tab_id));
  return live?.tab_id ?? tabs.find((t) => t.name === c.name)?.id ?? null;
}

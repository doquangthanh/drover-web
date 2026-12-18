// Design Mode: check what the page's picker sent (the page is untrusted) and turn it into one text block for an agent.

export interface PickSource { file: string | null; line: number | null; column: number | null; components: string[] }
export interface PickPayload {
  url: string; title: string; tag: string; name: string; selector: string; text: string; html: string;
  lookup?: string[]; parent: string | null; children: string[]; rect: { x: number; y: number; width: number; height: number };
  styles: Record<string, string>; source: PickSource;
}

const LIMITS = { short: 300, html: 4200, styles: 40 };
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const posInt = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

/** A clean copy of a `{drover:"pick"}` payload, or null when it does not look like one. Every field is capped. */
export function readPick(data: unknown): PickPayload | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  const tag = str(d.tag, 40), selector = str(d.selector, 1000);
  if (!/^[a-z][a-z0-9-]*$/.test(tag) || !selector) return null;
  const styles: Record<string, string> = {};
  if (d.styles && typeof d.styles === "object") {
    for (const [k, v] of Object.entries(d.styles).slice(0, LIMITS.styles)) {
      if (/^[a-z-]{1,40}$/.test(k) && typeof v === "string") styles[k] = v.slice(0, 200);
    }
  }
  const src = d.source && typeof d.source === "object" ? d.source : {};
  const r = d.rect && typeof d.rect === "object" ? d.rect : {};
  return {
    lookup: Array.isArray(d.lookup) ? d.lookup.slice(0, 5).map((v: unknown) => str(v, 200)).filter(Boolean) : [],
    url: str(d.url, 2000), title: str(d.title, 200), tag, name: str(d.name, 200) || tag, selector,
    text: str(d.text, LIMITS.short), html: str(d.html, LIMITS.html), parent: str(d.parent, 200) || null,
    children: Array.isArray(d.children) ? d.children.slice(0, 8).map((c: unknown) => str(c, 120)).filter(Boolean) : [],
    rect: { x: num(r.x), y: num(r.y), width: num(r.width), height: num(r.height) }, styles,
    source: {
      file: str(src.file, 500) || null, line: posInt(src.line), column: posInt(src.column),
      components: Array.isArray(src.components) ? src.components.slice(0, 6).map((c: unknown) => str(c, 80)).filter(Boolean) : [],
    },
  };
}

/** What the desktop window adds to a pick: a screenshot of the element and what went wrong in the page. */
export interface PickExtras { screenshot: string | null; thumb: string | null; console: string[]; network: string[]; note: string | null }
/** Which extras go into the text sent to the agent. */
export interface PickInclude { shot: boolean; console: boolean; network: boolean }
export const INCLUDE_ALL: PickInclude = { shot: true, console: true, network: true };

const lines = (v: unknown): string[] => (Array.isArray(v) ? v.slice(-50).map((l) => str(l, 300)).filter(Boolean) : []);

/** A clean copy of a pick's `extras` (from the desktop window), or null when absent. */
export function readExtras(v: unknown): PickExtras | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  const thumb = str(d.thumb, 400_000);
  return {
    screenshot: str(d.screenshot, 1000) || null, thumb: thumb.startsWith("data:image/png;base64,") ? thumb : null,
    console: lines(d.console), network: lines(d.network), note: str(d.note, 300) || null,
  };
}

/** `src/App.tsx:12:5` from a source hint; a dev server path like `/home/me/app/src/App.tsx` is kept as is. */
export function sourceLine(s: PickSource): string | null {
  if (!s.file) return null;
  return s.file + (s.line ? `:${s.line}` + (s.column ? `:${s.column}` : "") : "");
}

/** The block pasted into the agent's prompt. `where` is the page as the user sees it (`localhost:3000/checkout`). */
export function formatPick(p: PickPayload, where: string, note = "", extras: PickExtras | null = null,
  include: PickInclude = INCLUDE_ALL): string {
  const lines = [`[Design Mode] <${p.name}> on ${where}`, `selector: ${p.selector}`];
  const src = sourceLine(p.source);
  if (p.lookup?.length) lines.push("Search in code: " + p.lookup.join(" · "));
  if (src) lines.push(`source: ${src}`);
  if (p.source.components.length) lines.push(`components: ${[...p.source.components].reverse().join(" > ")}`);
  lines.push(`box: ${p.rect.width}×${p.rect.height} at (${p.rect.x}, ${p.rect.y})`);
  if (p.text) lines.push(`text: "${p.text}"`);
  const styles = Object.entries(p.styles).map(([k, v]) => `${k}: ${v}`).join("; ");
  if (styles) lines.push(`styles: ${styles}`);
  if (p.parent) lines.push(`parent: ${p.parent}` + (p.children.length ? ` · children: ${p.children.join(", ")}` : ""));
  else if (p.children.length) lines.push(`children: ${p.children.join(", ")}`);
  if (p.html) lines.push("html:", "```html", p.html.replace(/```/g, "ʼʼʼ"), "```");
  if (extras?.screenshot && include.shot) lines.push(`screenshot: ${extras.screenshot}`);
  if (extras?.console.length && include.console) lines.push(`console (${extras.console.length}):`, ...extras.console.map((l) => `- ${l}`));
  if (extras?.network.length && include.network) lines.push(`failed requests (${extras.network.length}):`, ...extras.network.map((l) => `- ${l}`));
  const ask = note.trim();
  return lines.join("\n") + "\n" + (ask ? `Change: ${ask}` : "");
}

/** The one line pasted into the prompt when the full block is saved in a file (`details`, from `browser.save_pick`). */
export function compactPick(p: PickPayload, where: string, details: string, note = "", extras: PickExtras | null = null,
  include: PickInclude = INCLUDE_ALL): string {
  const src = sourceLine(p.source);
  const parts = [`[Design Mode] <${p.name}> on ${where}`, src ?? `selector: ${p.selector}`].join(" ");
  const shot = extras?.screenshot && include.shot ? `, screenshot: ${extras.screenshot}` : "";
  const ask = note.trim();
  return `${parts} — details: ${details}${shot}\n` + (ask ? `Change: ${ask}` : "");
}

// Pure helpers of the Browser view: what the address box accepts, the proxy URL, ports seen in terminal output.
// The daemon checks the address again (`browser.open`); this copy only gives instant feedback.

export interface Address { port: number; path: string }
/** A daemon proxy (`browser.open` result). */
export interface Proxy { id: string; port: number; secret: string; target_port: number; path: string }

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

/** `3000`, `:3000`, `localhost:3000/x`, `http://127.0.0.1:3000/x?y`, `[::1]:5173`; anything else -> null. */
export function parseAddress(input: string): Address | null {
  let s = input.trim();
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(s);
  if (scheme) {
    if (scheme[1].toLowerCase() !== "http") return null;
    s = s.slice(scheme[0].length);
  }
  if (/^:?\d+(?=$|[/?#])/.test(s)) s = "localhost:" + s.replace(/^:/, "");
  const cut = s.search(/[/?#]/);
  const authority = cut < 0 ? s : s.slice(0, cut);
  let path = (cut < 0 ? "" : s.slice(cut)).split("#")[0];
  if (authority.includes("@")) return null;
  const m = /^(?:\[([^\]]+)\]|([^:]+)):(\d+)$/.exec(authority);
  if (!m) return null;
  const host = (m[1] ?? m[2]).toLowerCase(), port = Number(m[3]);
  if (!LOOPBACK.has(host) || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (!path.startsWith("/")) path = "/" + path;
  return { port, path };
}

/** Desktop window (real pages, no proxy): any http(s) address. `5173` / `localhost:5173/x` -> http://localhost,
 * `example.com/x` -> https://, an explicit http(s) URL as is; other schemes, user:password@ and junk -> null. */
export function parseDesktopAddress(input: string): string | null {
  const s = input.trim();
  if (!s || s.length > 4096 || /\s/.test(s)) return null;
  const local = parseAddress(s);
  let url = s;
  if (local && !/^https?:\/\//i.test(s)) url = `http://localhost:${local.port}${local.path}`;
  else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) url = (/^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(s) ? "http://" : "https://") + s;
  try {
    const u = new URL(url);
    if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password || !u.hostname) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** How the address box shows a real page: no `http://`, no trailing `/` after a bare host. */
export function displayPageUrl(href: string): string {
  return href.replace(/^http:\/\//, "").replace(/^((?:https:\/\/)?[^/?#]+)\/$/, "$1");
}

/** How the address box shows a page: `localhost:3000/checkout`. */
export function displayUrl(port: number, path: string): string {
  return `localhost:${port}${path === "/" ? "" : path}`;
}

/** The iframe address: the proxy port on the host the UI was opened from (so a phone on the tailnet works too).
 * The secret rides along once; the proxy turns it into a cookie and drops it from the URL. */
export function proxySrc(loc: { protocol: string; hostname: string }, proxy: Proxy, path: string): string {
  const host = loc.hostname.includes(":") && !loc.hostname.startsWith("[") ? `[${loc.hostname}]` : loc.hostname;
  const sep = path.includes("?") ? "&" : "?";
  return `http://${host}:${proxy.port}${path}${sep}__drover_bp=${encodeURIComponent(proxy.secret)}`;
}

/** The dev-server path of a page the picker reported (`location.href` inside the proxy), or null if it left it. */
export function pathFromHref(href: string, proxyPort: number): string | null {
  try {
    const u = new URL(href);
    return u.port === String(proxyPort) ? u.pathname + u.search + u.hash : null;
  } catch {
    return null;
  }
}

const PORT_RE = /\b(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):(\d{2,5})\b/g;

/** Dev-server ports printed in terminal lines (`Local: http://localhost:5173/`), newest first, at most `max`. */
export function findPorts(lines: string[], exclude: number[] = [], max = 6): number[] {
  const out: number[] = [];
  for (let i = lines.length - 1; i >= 0 && out.length < max; i--) {
    const found = [...lines[i].matchAll(PORT_RE)].map((m) => Number(m[1])).reverse();
    for (const port of found) {
      if (port > 0 && port < 65536 && !out.includes(port) && !exclude.includes(port)) out.push(port);
      if (out.length >= max) break;
    }
  }
  return out;
}

/** `#browser?space=<id>&url=localhost:5173`: how the native window (and links) point at the Browser view. */
export interface BrowserHash { space: string; url: string }

/** The target of a location hash, or null when it is not a browser link (pure). `hash` may start with "#". */
export function parseBrowserHash(hash: string): BrowserHash | null {
  const h = hash.replace(/^#/, "");
  const q = h.indexOf("?");
  if (q < 0 || h.slice(0, q) !== "browser") return null;
  const p = new URLSearchParams(h.slice(q + 1));
  const space = p.get("space"), url = p.get("url") ?? "";
  if (!space || (url && !parseAddress(url))) return null;
  return { space, url };
}

/** Only explicit address-bar submissions may become Google searches. */
export function desktopOmnibox(input: string): string | null {
  const text = input.trim();
  if (!text || text.length > 4096 || /[\r\n]/.test(text)) return null;
  // Never turn pasted local paths or URL credentials into a Google query.
  if (/^(?:[\/\\]|\.{1,2}\/|~\/|[a-z]:[\\/])/i.test(text) || /^[^\s/]*@/.test(text)) return null;
  const operator = /^(?:site|filetype|intitle|inurl):/i.test(text);
  const address = /^(?:[a-z][\w+.-]*:|:|localhost(?:[/?#]|$)|\[|\d+(?:[/?#]|$))/i.test(text);
  const domain = /^[^\s/?#]+\.[^\s/?#]+(?:[/?#]|$)/.test(text);
  if (!operator && (address || domain)) return parseDesktopAddress(text);
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", text);
  return url.href.length <= 4096 ? url.href : null;
}

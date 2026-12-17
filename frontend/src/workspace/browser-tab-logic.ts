// Browser tabs of a tab group (pure, tested). Rules ported from the removed GPUI window.

/** A web address from typed text: `localhost:3000` -> `http://localhost:3000`. Null for spaces, any scheme but
 * http/https (`javascript:`, `file:`, `data:`, `mailto:`) or a host with odd characters. */
export function normalizeUrl(input: string): string | null {
  const s = input.trim();
  if (!s || /[\s\u0000-\u001f\u007f]/.test(s)) return null;
  const cut = s.indexOf("://");
  let scheme = "http", rest = s;
  if (cut >= 0) {
    scheme = s.slice(0, cut).toLowerCase();
    if (scheme !== "http" && scheme !== "https") return null;
    rest = s.slice(cut + 3);
  }
  const host = rest.split(/[/?#]/)[0];
  const colon = host.lastIndexOf(":");
  let name = host;
  if (colon >= 0) {
    const port = host.slice(colon + 1);
    if (!port || !/^\d+$/.test(port)) return null; // `javascript:alert(1)`, `mailto:a@b`
    name = host.slice(0, colon);
  }
  return name && /^[A-Za-z0-9.\-_[\]:]+$/.test(name) ? `${scheme}://${rest}` : null;
}

/** For quick open: only text that clearly is an address (a scheme, `localhost`, `host:port` or `www.`), so a file
 * name like `main.rs` stays a file search. */
export function urlFromQuery(query: string): string | null {
  const q = query.trim();
  const host = (q.includes("://") ? q.slice(q.indexOf("://") + 3) : q).split(/[/?#]/)[0].toLowerCase();
  const clear = q.includes("://") || host.includes(":") || host === "localhost" || host.startsWith("www.");
  return clear ? normalizeUrl(q) : null;
}

/** `layout.open` params for a browser tab (the daemon allows http/https only, too). */
export function browserOpenParams(space: string, url: string): Record<string, unknown> {
  const host = (url.includes("://") ? url.slice(url.indexOf("://") + 3) : url).split(/[/?#]/)[0] || url;
  return { space, kind: "browser", props: { url }, title: host };
}

// Pure part of the location-hash links: which pane a `#pane?id=..` link names.

/** `#pane?id=%253` -> "%3" (pane ids start with "%", so links encode them). Null when it is not a pane link. */
export function parsePaneHash(hash: string): string | null {
  const h = hash.replace(/^#/, "");
  const q = h.indexOf("?");
  if (q < 0 || h.slice(0, q) !== "pane") return null;
  const id = new URLSearchParams(h.slice(q + 1)).get("id");
  return id && id.length <= 64 && /^[%\w:.-]+$/.test(id) ? id : null;
}

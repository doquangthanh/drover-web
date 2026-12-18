// Diff and file tabs of a tab group (pure, tested). Same props as before (ported from the removed GPUI window), so
// both clients open each other's tabs: file `{path}`, diff `{path, base}`; `path` is relative to the space.

/** A path inside the space: relative, no drive, no `..` (the daemon checks the same). */
export function safeRel(path: unknown): path is string {
  return typeof path === "string" && path !== "" && !/^[/\\]/.test(path) && !path.includes(":") && !path.split(/[/\\]/).includes("..");
}

/** `layout.open` params: a diff or a file in the focused group, or in a new group to its right. */
export function openParams(space: string, kind: "diff" | "file", path: string, base = "", split = false): Record<string, unknown> {
  const name = path.split("/").pop() || path;
  const props: Record<string, string> = { path };
  if (kind === "diff") props.base = base || "HEAD";
  return { space, kind, props, title: kind === "diff" ? `${name} (diff)` : name, ...(split ? { split: "right" } : {}) };
}

/** The RPC that fills a tab, or null when its path is not usable. */
export function fetchPlan(kind: string, props: Record<string, unknown> | undefined, space: string, cwd: string):
  { method: "files.read" | "worktree.diff"; params: Record<string, unknown> } | null {
  const path = props?.path;
  if (!safeRel(path)) return null;
  if (kind === "file") return { method: "files.read", params: { space, path } };
  if (kind === "diff") {
    const base = typeof props?.base === "string" && props.base ? props.base : "HEAD";
    return { method: "worktree.diff", params: { path: cwd, base, file: path } };
  }
  return null;
}

export type DocBody =
  | { type: "text"; lines: string[] }
  | { type: "diff"; text: string }
  | { type: "note"; text: string }
  | { type: "error"; text: string };

/** What a `files.read` reply shows. */
export function fileBody(r: { error?: string; binary?: boolean; size?: number; text?: string } | null): DocBody {
  if (!r) return { type: "error", text: "No answer from the server." };
  if (r.error) return { type: "error", text: r.error };
  if (r.binary) return { type: "note", text: `Binary file (${r.size ?? 0} bytes): not shown.` };
  if (typeof r.text === "string") return { type: "text", lines: r.text.replace(/\r?\n$/, "").split(/\r?\n/) };
  return { type: "note", text: "This file has no text to show." };
}

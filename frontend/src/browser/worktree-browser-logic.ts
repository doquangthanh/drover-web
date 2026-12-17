// A Browser page can belong to one worktree of a space. Its state and its desktop page are keyed by a string:
// the space id alone (no worktree) or `<space id>:wt<hash of the path>`. The desktop window only accepts
// [\w:.-] up to 80 chars as a page id (page-rules.ts `tabId`), so the path itself cannot be the key.

/** Short stable hash of a path (djb2, base 36), slashes and case kept apart: "/a/b" and "/a/B" differ. */
export function pathHash(path: string): string {
  let h = 5381;
  for (let i = 0; i < path.length; i++) h = ((h * 33) ^ path.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function worktreeBrowserKey(spaceId: string, worktree: string | null | undefined): string {
  return worktree ? `${spaceId}:wt${pathHash(worktree.replace(/\\/g, "/").replace(/\/+$/, ""))}` : spaceId;
}

/** Is `cwd` inside the worktree folder (or the folder itself)? */
export function inWorktree(cwd: string | undefined, worktree: string): boolean {
  if (!cwd) return false;
  const a = cwd.replace(/\\/g, "/").replace(/\/+$/, ""), b = worktree.replace(/\\/g, "/").replace(/\/+$/, "");
  return a === b || a.startsWith(b + "/");
}

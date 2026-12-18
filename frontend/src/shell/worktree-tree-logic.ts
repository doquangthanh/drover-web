// Pure helper for the sidebar worktree tree: which worktree does each agent belong to.
import type { Pane } from "../core/protocol-types";

const norm = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");

/** Agents grouped by the worktree holding their cwd. Longest matching path wins, so a main worktree that contains
 *  another one does not swallow its agents. Agents outside every worktree are dropped. */
export function agentsByWorktree(paths: string[], agents: Pane[]): Map<string, Pane[]> {
  const out = new Map<string, Pane[]>(paths.map((p) => [p, []]));
  const sorted = [...paths].sort((a, b) => b.length - a.length);
  for (const a of agents) {
    if (!a.cwd) continue;
    const cwd = norm(a.cwd);
    const hit = sorted.find((p) => cwd === norm(p) || cwd.startsWith(norm(p) + "/"));
    if (hit) out.get(hit)!.push(a);
  }
  return out;
}

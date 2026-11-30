// Pure helpers for the Runs view: how a task or run reads, what needs the user, the task graph layout. Unit-tested.
import type { Pane } from "../core/protocol-types";
import type { OrchDispatch, OrchGate, OrchRun, OrchSnapshot, OrchTask } from "./orch-types";

export const MAX_ATTEMPTS = 3;

export const last = <T,>(a: T[]): T | undefined => a[a.length - 1];

export type Tone = "done" | "working" | "needs" | "pending" | "blocked" | "failed";
export interface Chip { label: string; tone: Tone; note: string }

export const activeDispatch = (task: OrchTask, dispatches: OrchDispatch[]): OrchDispatch | undefined =>
  dispatches.find((d) => d.task === task.id && d.status === "active");

const paneOf = (d: OrchDispatch | undefined, panes: Pane[]): Pane | undefined => (d?.pane ? panes.find((p) => p.id === d.pane) : undefined);

/** How a task reads in the table: a label, a tone and a one-line note. */
export function taskChip(task: OrchTask, snap: Pick<OrchSnapshot, "tasks" | "dispatches" | "gates">, panes: Pane[]): Chip {
  const attempt = `attempt ${task.attempts} of ${MAX_ATTEMPTS}`;
  switch (task.status) {
    case "completed": return { label: "Completed", tone: "done", note: "" };
    case "dispatched": {
      const blocked = paneOf(activeDispatch(task, snap.dispatches), panes)?.state === "blocked";
      return blocked ? { label: "Needs you", tone: "needs", note: attempt } : { label: "Working", tone: "working", note: attempt };
    }
    case "ready": return { label: "Ready", tone: "pending", note: "can start now" };
    case "pending": {
      const unmet = task.deps.map((id) => snap.tasks.find((t) => t.id === id)).find((t) => t && t.status !== "completed");
      return { label: "Pending", tone: "pending", note: unmet ? `waits for ${unmet.title}` : "waits" };
    }
    case "blocked": return { label: "Blocked", tone: "blocked", note: snap.gates.some((g) => g.task === task.id && !g.resolution) ? "open gate" : "blocked by hand" };
    case "failed": return { label: "Failed", tone: "failed", note: task.attempts >= MAX_ATTEMPTS ? `${task.attempts} attempts, none left` : attempt };
  }
}

export interface NeedsYou { prompts: { dispatch: OrchDispatch; task: OrchTask; pane: Pane }[]; gates: { gate: OrchGate; task: OrchTask | undefined }[] }

/** Workers waiting at a permission prompt, and open gates, of one run. */
export function needsYou(runId: string, snap: OrchSnapshot, panes: Pane[]): NeedsYou {
  const prompts: NeedsYou["prompts"] = [];
  for (const d of snap.dispatches.filter((x) => x.run === runId && x.status === "active")) {
    const pane = paneOf(d, panes), task = snap.tasks.find((t) => t.id === d.task);
    if (pane?.state === "blocked" && task) prompts.push({ dispatch: d, task, pane });
  }
  const gates = snap.gates.filter((g) => g.run === runId && !g.resolution).map((gate) => ({ gate, task: snap.tasks.find((t) => t.id === gate.task) }));
  return { prompts, gates };
}

export const needsCount = (n: NeedsYou): number => n.prompts.length + n.gates.length;

export function totalNeedsYou(snap: OrchSnapshot | null, panes: Pane[]): number {
  if (!snap) return 0;
  return snap.runs.filter((r) => r.status === "active").reduce((sum, r) => sum + needsCount(needsYou(r.id, snap, panes)), 0);
}

export interface RunState { label: string; tone: Tone; needs: number; line: string }

export function runState(run: OrchRun, snap: OrchSnapshot, panes: Pane[]): RunState {
  const tasks = snap.tasks.filter((t) => t.run === run.id), needs = needsCount(needsYou(run.id, snap, panes));
  const n = (s: string) => tasks.filter((t) => t.status === s).length;
  const parts = [`${tasks.length} task${tasks.length === 1 ? "" : "s"}`];
  if (n("completed")) parts.push(`${n("completed")} done`);
  if (n("failed")) parts.push(`${n("failed")} failed`);
  if (needs) parts.push(`${needs} need${needs === 1 ? "s" : ""} you`);
  const line = parts.join(" · ");
  if (run.status === "done") return { label: "Done", tone: "done", needs, line };
  if (run.status === "cancelled") return { label: "Cancelled", tone: "pending", needs, line };
  if (needs) return { label: `${needs} need${needs === 1 ? "s" : ""} you`, tone: "needs", needs, line };
  if (n("dispatched")) return { label: "Working", tone: "working", needs, line };
  if (n("failed")) return { label: "Failed", tone: "failed", needs, line };
  if (tasks.length && n("completed") === tasks.length) return { label: "All tasks done", tone: "done", needs, line };
  return { label: tasks.length ? "Idle" : "No tasks yet", tone: "pending", needs, line };
}

const RANK: Record<Tone, number> = { needs: 0, working: 1, failed: 2, blocked: 3, pending: 4, done: 5 };

/** Runs that need you first, then working, then the rest, newest first. Finished runs go last. */
export function sortRuns(runs: OrchRun[], stateOf: (r: OrchRun) => RunState): OrchRun[] {
  const key = (r: OrchRun) => (r.status === "active" ? RANK[stateOf(r).tone] : 9);
  return runs.slice().sort((a, b) => key(a) - key(b) || b.created_at - a.created_at);
}

export interface GraphNode { task: OrchTask; x: number; y: number }
export interface GraphEdge { from: string; to: string; d: string }
export const NODE_W = 132, NODE_H = 46;
const GAP_X = 52, GAP_Y = 22, PAD = 14;

/** Tasks in columns by depth (longest chain of dependencies before them), with an edge per dependency. */
export function graphLayout(tasks: OrchTask[]): { nodes: GraphNode[]; edges: GraphEdge[]; width: number; height: number } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const depth = new Map<string, number>();
  const visit = (t: OrchTask, seen: Set<string>): number => {
    const known = depth.get(t.id);
    if (known !== undefined) return known;
    if (seen.has(t.id)) return 0; // a cycle cannot happen (dependencies must exist first); do not loop if the data is odd
    seen.add(t.id);
    const d = Math.max(-1, ...t.deps.map((id) => byId.get(id)).filter((x): x is OrchTask => !!x).map((x) => visit(x, seen))) + 1;
    depth.set(t.id, d);
    return d;
  };
  tasks.forEach((t) => visit(t, new Set()));
  const rows = new Map<number, number>();
  const nodes = tasks.map((task) => {
    const col = depth.get(task.id) ?? 0, row = rows.get(col) ?? 0;
    rows.set(col, row + 1);
    return { task, x: PAD + col * (NODE_W + GAP_X), y: PAD + row * (NODE_H + GAP_Y) };
  });
  const at = new Map(nodes.map((n) => [n.task.id, n]));
  const edges: GraphEdge[] = [];
  for (const n of nodes) {
    for (const dep of n.task.deps) {
      const a = at.get(dep);
      if (!a) continue;
      const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = n.x, y2 = n.y + NODE_H / 2, mid = (x1 + x2) / 2;
      edges.push({ from: dep, to: n.task.id, d: `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2 - 2} ${y2}` });
    }
  }
  const cols = Math.max(0, ...depth.values()) + 1, maxRows = Math.max(1, ...rows.values());
  return { nodes, edges, width: PAD * 2 + cols * NODE_W + (cols - 1) * GAP_X, height: PAD * 2 + maxRows * NODE_H + (maxRows - 1) * GAP_Y };
}

export function ago(now: number, at: number): string {
  const s = Math.max(0, Math.round(now - at));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + "…" : s);
export const shortId = (id: string): string => id.replace(/^(run|task|disp|msg|gate)_/, "").slice(0, 6);

/** Set `key = value` under `[section]` of a TOML text, keeping everything else (comments, order). Creates the section when missing. */
export function setTomlBool(text: string, section: string, key: string, value: boolean): string {
  const lines = text.split("\n");
  const header = (l: string) => /^\s*\[[^\]]+\]\s*(#.*)?$/.test(l);
  const start = lines.findIndex((l) => new RegExp(`^\\s*\\[${section.replace(/\./g, "\\.")}\\]\\s*(#.*)?$`).test(l));
  if (start < 0) return text.trim() === "" ? `[${section}]\n${key} = ${value}\n` : text.replace(/\n*$/, "\n") + `\n[${section}]\n${key} = ${value}\n`;
  let end = lines.findIndex((l, i) => i > start && header(l));
  if (end < 0) end = lines.length;
  const keyRe = new RegExp(`^(\\s*${key}\\s*=\\s*)(true|false)(.*)$`);
  for (let i = start + 1; i < end; i++) {
    const m = keyRe.exec(lines[i]!);
    if (m) { lines[i] = `${m[1]}${value}${m[3]}`; return lines.join("\n"); }
  }
  lines.splice(start + 1, 0, `${key} = ${value}`);
  return lines.join("\n");
}

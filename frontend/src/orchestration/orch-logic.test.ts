import { describe, expect, it } from "vitest";
import type { Pane } from "../core/protocol-types";
import { ago, graphLayout, needsYou, runState, setTomlBool, shortId, sortRuns, taskChip, totalNeedsYou } from "./orch-logic";
import type { OrchDispatch, OrchGate, OrchRun, OrchSnapshot, OrchTask } from "./orch-types";

const task = (id: string, status: OrchTask["status"], deps: string[] = [], extra: Partial<OrchTask> = {}): OrchTask =>
  ({ id, run: "r1", title: `T ${id}`, spec: "", deps, status, result: null, attempts: 0, created_at: 1, ...extra });
const disp = (id: string, taskId: string, pane: string | null, status: OrchDispatch["status"] = "active"): OrchDispatch =>
  ({ id, task: taskId, run: "r1", attempt: 1, pane, worktree: null, agent: "claude", status, keep_open: false, released: false, started_at: 1, ended_at: null });
const run = (id: string, extra: Partial<OrchRun> = {}): OrchRun => ({ id, objective: "x", status: "active", coordinator: null, created_at: 1, counts: {}, unread: 0, ...extra });
const pane = (id: string, state: Pane["state"]): Pane => ({ id, state } as Pane);
const gate = (id: string, taskId: string, resolution: string | null = null): OrchGate => ({ id, run: "r1", task: taskId, question: "ok?", options: ["yes", "no"], resolution, created_at: 1 });
const snap = (tasks: OrchTask[], dispatches: OrchDispatch[] = [], gates: OrchGate[] = [], runs: OrchRun[] = [run("r1")]): OrchSnapshot => ({ runs, tasks, dispatches, gates, current_run: "r1" });

describe("taskChip", () => {
  it("reads each status", () => {
    const t = [task("a", "completed"), task("b", "dispatched", [], { attempts: 2 }), task("c", "pending", ["b"]), task("d", "ready"), task("e", "blocked"), task("f", "failed", [], { attempts: 3 })];
    const s = snap(t, [disp("d1", "b", "%2")], [gate("g", "e")]);
    const chip = (id: string, panes: Pane[] = [pane("%2", "working")]) => taskChip(t.find((x) => x.id === id)!, s, panes);
    expect(chip("a")).toMatchObject({ label: "Completed", tone: "done" });
    expect(chip("b")).toMatchObject({ label: "Working", tone: "working", note: "attempt 2 of 3" });
    expect(chip("b", [pane("%2", "blocked")])).toMatchObject({ label: "Needs you", tone: "needs" });
    expect(chip("c")).toMatchObject({ label: "Pending", note: "waits for T b" });
    expect(chip("d")).toMatchObject({ label: "Ready" });
    expect(chip("e")).toMatchObject({ label: "Blocked", note: "open gate" });
    expect(chip("f")).toMatchObject({ label: "Failed", note: "3 attempts, none left" });
  });
  it("says a hand-blocked task is blocked by hand", () => {
    const t = [task("e", "blocked")];
    expect(taskChip(t[0]!, snap(t), []).note).toBe("blocked by hand");
  });
});

describe("needsYou and runState", () => {
  const t = [task("a", "dispatched"), task("b", "blocked")];
  const s = snap(t, [disp("d1", "a", "%2")], [gate("g", "b"), gate("g2", "b", "yes")]);
  it("lists blocked workers and open gates only", () => {
    const n = needsYou("r1", s, [pane("%2", "blocked")]);
    expect(n.prompts.map((p) => p.task.id)).toEqual(["a"]);
    expect(n.gates.map((g) => g.gate.id)).toEqual(["g"]);
    expect(needsYou("r1", s, [pane("%2", "working")]).prompts).toEqual([]);
    expect(totalNeedsYou(s, [pane("%2", "blocked")])).toBe(2);
    expect(totalNeedsYou(null, [])).toBe(0);
  });
  it("summarises a run", () => {
    expect(runState(run("r1"), s, [pane("%2", "blocked")])).toMatchObject({ label: "2 need you", tone: "needs", line: "2 tasks · 2 need you" });
    expect(runState(run("r1"), s, [pane("%2", "working")]).label).toBe("1 needs you"); // the open gate
    expect(runState(run("r1"), snap(t, [disp("d1", "a", "%2")]), [pane("%2", "working")]).label).toBe("Working");
    const done = snap([task("a", "completed"), task("b", "completed")]);
    expect(runState(run("r1"), done, [])).toMatchObject({ label: "All tasks done", line: "2 tasks · 2 done" });
    expect(runState(run("r1", { status: "done" }), done, []).label).toBe("Done");
    expect(runState(run("r1", { status: "cancelled" }), done, []).label).toBe("Cancelled");
    expect(runState(run("r1"), snap([task("a", "failed")]), []).label).toBe("Failed");
    expect(runState(run("r1"), snap([]), []).label).toBe("No tasks yet");
  });
  it("sorts runs that need you first and finished ones last", () => {
    const runs = [run("old", { created_at: 1, status: "done" }), run("quiet", { created_at: 5 }), run("busy", { created_at: 2 }), run("new", { created_at: 9 })];
    const tone: Record<string, string> = { old: "done", quiet: "pending", busy: "needs", new: "working" };
    const state = (r: OrchRun) => ({ label: "", tone: tone[r.id] as never, needs: 0, line: "" });
    expect(sortRuns(runs, state).map((r) => r.id)).toEqual(["busy", "new", "quiet", "old"]);
  });
});

describe("graphLayout", () => {
  it("puts tasks in columns by dependency depth with one edge per dependency", () => {
    const t = [task("a", "completed"), task("b", "ready"), task("c", "pending", ["a", "b"]), task("d", "pending", ["c"]), task("e", "pending", ["gone"])];
    const g = graphLayout(t);
    const col = (id: string) => g.nodes.find((n) => n.task.id === id)!.x;
    expect(col("a")).toBe(col("b"));
    expect(col("c")).toBeGreaterThan(col("a"));
    expect(col("d")).toBeGreaterThan(col("c"));
    expect(col("e")).toBe(col("a")); // an unknown dependency counts as none
    expect(g.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(["a>c", "b>c", "c>d"]);
    expect(g.width).toBeGreaterThan(0);
    expect(graphLayout([]).nodes).toEqual([]);
  });
});

describe("small helpers", () => {
  it("formats time and ids", () => {
    expect(ago(100, 95)).toBe("just now");
    expect(ago(1000, 700)).toBe("5 min ago");
    expect(ago(10000, 1000)).toBe("2 h ago");
    expect(shortId("task_a1b2c3d4e5")).toBe("a1b2c3");
  });
});

describe("setTomlBool", () => {
  it("replaces a value, keeping the rest", () => {
    expect(setTomlBool("[orchestration]\nenabled = false  # off\nmax = 3\n", "orchestration", "enabled", true)).toBe("[orchestration]\nenabled = true  # off\nmax = 3\n");
  });
  it("adds the key to an existing section, only inside that section", () => {
    const out = setTomlBool("[a]\nenabled = false\n[orchestration]\nmax = 3\n[b]\nx = 1\n", "orchestration", "enabled", true);
    expect(out).toBe("[a]\nenabled = false\n[orchestration]\nenabled = true\nmax = 3\n[b]\nx = 1\n");
  });
  it("creates the section when it is missing, also for an empty file", () => {
    expect(setTomlBool("theme = \"dark\"\n", "orchestration", "enabled", true)).toBe("theme = \"dark\"\n\n[orchestration]\nenabled = true\n");
    expect(setTomlBool("", "orchestration", "enabled", true)).toBe("[orchestration]\nenabled = true\n");
  });
});

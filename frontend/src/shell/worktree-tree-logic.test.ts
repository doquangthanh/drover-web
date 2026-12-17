import { describe, expect, it } from "vitest";
import type { Pane } from "../core/protocol-types";
import { agentsByWorktree } from "./worktree-tree-logic";

const pane = (id: string, cwd?: string) => ({ id, cwd } as Pane);

describe("agentsByWorktree", () => {
  it("puts an agent in the deepest worktree that holds its cwd", () => {
    const m = agentsByWorktree(["/r", "/r/wt/a"], [pane("1", "/r/wt/a/src"), pane("2", "/r/x"), pane("3", "/r/wt/a")]);
    expect(m.get("/r/wt/a")!.map((p) => p.id)).toEqual(["1", "3"]);
    expect(m.get("/r")!.map((p) => p.id)).toEqual(["2"]);
  });
  it("ignores agents with no cwd or outside every worktree, and does not match a sibling prefix", () => {
    const m = agentsByWorktree(["/r"], [pane("1"), pane("2", "/other"), pane("3", "/rx")]);
    expect(m.get("/r")).toEqual([]);
  });
});

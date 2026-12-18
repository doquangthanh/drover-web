import { describe, expect, it } from "vitest";
import { inWorktree, worktreeBrowserKey } from "./worktree-browser-logic";

describe("worktreeBrowserKey", () => {
  it("is the space id without a worktree", () => {
    expect(worktreeBrowserKey("s1", null)).toBe("s1");
    expect(worktreeBrowserKey("s1", undefined)).toBe("s1");
  });
  it("is stable, differs per path, and fits the desktop tab-id rule", () => {
    const a = worktreeBrowserKey("s1", "/home/x/repo/wt/a");
    expect(a).toBe(worktreeBrowserKey("s1", "/home/x/repo/wt/a/"));
    expect(a).not.toBe(worktreeBrowserKey("s1", "/home/x/repo/wt/b"));
    expect(a).not.toBe(worktreeBrowserKey("s2", "/home/x/repo/wt/a"));
    expect(a).toMatch(/^[\w:.-]{1,80}$/);
  });
});

describe("inWorktree", () => {
  it("matches the folder and its children, not a sibling prefix", () => {
    expect(inWorktree("/r/wt/a", "/r/wt/a")).toBe(true);
    expect(inWorktree("/r/wt/a/src", "/r/wt/a/")).toBe(true);
    expect(inWorktree("/r/wt/ab", "/r/wt/a")).toBe(false);
    expect(inWorktree(undefined, "/r")).toBe(false);
  });
});

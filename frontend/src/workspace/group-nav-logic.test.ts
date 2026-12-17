import { describe, expect, it } from "vitest";
import { currentItem, previousRecent, pushRecent, quickAgents, quickRows, stepTarget } from "./group-nav-logic";
import type { SpaceLayout } from "./group-tree";

const l: SpaceLayout = {
  focused: "g2", items: { d1: { kind: "file" }, d2: { kind: "diff" } },
  root: { split: "row", ratio: 0.5, a: { group: "g1", tabs: ["t1", "d1"], active: "t1" }, b: { group: "g2", tabs: ["t2", "d2"], active: "d2" } },
};

describe("tab group navigation", () => {
  it("knows the tab in front", () => {
    expect(currentItem(l)).toBe("d2");
    expect(currentItem({ ...l, root: { group: "g9", tabs: [] }, focused: "g9" })).toBeNull();
  });

  it("steps over all groups in tree order, or over the same kind", () => {
    expect(stepTarget(l, "d1", 1, false)).toBe("t2");
    expect(stepTarget(l, "d2", 1, false)).toBe("t1"); // wraps
    expect(stepTarget(l, "t1", -1, false)).toBe("d2");
    expect(stepTarget(l, "t1", 1, true)).toBe("t2");
    expect(stepTarget(l, "d1", 1, true)).toBeNull(); // the only file tab
    expect(stepTarget(l, "zz", 1, false)).toBeNull();
  });

  it("remembers recent tabs, newest first, capped", () => {
    let mru: string[] = [];
    for (const t of ["t1", "t2", "t1", "d1"]) mru = pushRecent(mru, t);
    expect(mru).toEqual(["d1", "t1", "t2"]);
    expect(previousRecent(mru, "d1", () => true)).toBe("t1");
    expect(previousRecent(mru, "d1", (id) => id !== "t1")).toBe("t2");
    for (let i = 0; i < 30; i++) mru = pushRecent(mru, `x${i}`);
    expect(mru).toHaveLength(20);
  });

  it("lists agents, a new terminal and files for quick open", () => {
    const panes = [
      { tab_id: "t1", space_id: "s", kind: "claude", name: "claude", cwd: "/home/me/app" },
      { tab_id: "t1", space_id: "s", kind: "codex", name: "codex", cwd: "/home/me/app" },
      { tab_id: "t2", space_id: "s", kind: "shell", name: "shell" },
      { tab_id: "t3", space_id: "s", kind: "codex", name: "review", cwd: "/x/y/z" },
      { tab_id: "t4", space_id: "other", kind: "claude", name: "far" },
    ];
    const agents = quickAgents(panes, "s", ["t3"]);
    expect(agents).toEqual([{ tab: "t1", name: "claude", kind: "claude", detail: "me/app" }]);
    const rows = quickRows(agents, ["src/app.ts", "README.md"], "");
    expect(rows.map((r) => r.label)).toEqual(["claude", "New terminal", "app.ts", "README.md"]);
    expect(rows[2].detail).toBe("src");
    expect(quickRows(agents, [], "TERM").map((r) => r.label)).toEqual(["New terminal"]);
    expect(quickRows(agents, ["a.ts"], "cláude").map((r) => r.label)).toEqual(["claude", "a.ts"]); // files are ranked by the daemon
  });
});

describe("quick open addresses", () => {
  it("puts an Open <url> row first when the text is clearly an address", () => {
    const rows = quickRows([], ["x.ts"], "localhost:5173/cart");
    expect(rows[0]).toEqual({ item: { type: "url", url: "http://localhost:5173/cart" }, label: "Open http://localhost:5173/cart", detail: "browser tab" });
    expect(quickRows([], [], "main.rs").some((r) => r.item.type === "url")).toBe(false);
  });
});

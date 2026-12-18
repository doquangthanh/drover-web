import { describe, expect, it } from "vitest";
import { activeOf, dropAction, dropZone, groupList, groupOf, kindOf, readSpaceLayout } from "./group-tree";

const raw = {
  s1: {
    v: 1, focused: "g2", items: { d9: { kind: "diff", title: "app.ts" } },
    root: { split: "row", ratio: 0.6, a: { group: "g1", tabs: ["t1", "d9"], active: "d9" }, b: { group: "g2", tabs: ["t2"] } },
  },
  bad: { focused: "g1", root: { split: "row", ratio: 0.5, a: { group: "g1", tabs: [3] }, b: { group: "g2", tabs: [] } } },
};

describe("tab groups", () => {
  it("reads a space's layout, rejects malformed ones", () => {
    const l = readSpaceLayout(raw, "s1")!;
    expect(groupList(l.root).map((g) => g.group)).toEqual(["g1", "g2"]);
    expect(readSpaceLayout(raw, "bad")).toBeNull();
    expect(readSpaceLayout(raw, "nope")).toBeNull();
    expect(readSpaceLayout(undefined, "s1")).toBeNull();
    expect(readSpaceLayout({ s: { focused: "g", root: { group: "g", tabs: [] } } }, "s")!.items).toEqual({});
  });

  it("finds groups, active tabs and kinds", () => {
    const l = readSpaceLayout(raw, "s1")!;
    expect(groupOf(l, "t2")?.group).toBe("g2");
    expect(groupOf(l, "zz")).toBeNull();
    expect(activeOf(groupOf(l, "t1")!)).toBe("d9");
    expect(activeOf({ group: "g", tabs: ["a", "b"], active: "gone" })).toBe("a");
    expect(activeOf({ group: "g", tabs: [] })).toBeNull();
    expect(kindOf(l, "d9")).toBe("diff");
    expect(kindOf(l, "t1")).toBe("terminal");
  });

  it("splits on the right or bottom quarter, moves in elsewhere", () => {
    const r = { left: 0, top: 0, width: 400, height: 200 };
    expect(dropZone(r, 200, 100)).toBe("center");
    expect(dropZone(r, 390, 100)).toBe("right");
    expect(dropZone(r, 200, 190)).toBe("down");
    expect(dropZone(r, 395, 160)).toBe("right"); // bottom-right corner: the nearer edge wins
    expect(dropZone(r, 310, 195)).toBe("down");
  });

  it("turns a drop into one RPC, or nothing when nothing would change", () => {
    const g1 = { group: "g1", tabs: ["t1", "d9"] }, g2 = { group: "g2", tabs: ["t2"] };
    expect(dropAction("t1", "g1", g2, "center")).toEqual({ rpc: "layout.move", params: { item: "t1", group: "g2" } });
    expect(dropAction("t1", "g1", g1, "center")).toBeNull();
    expect(dropAction("t1", "g1", g1, "right")).toEqual({ rpc: "layout.split", params: { item: "t1", group: "g1", direction: "right" } });
    expect(dropAction("t2", "g2", g2, "down")).toBeNull(); // the only tab of its own group
    expect(dropAction("t2", "g2", g1, "down")).toEqual({ rpc: "layout.split", params: { item: "t2", group: "g1", direction: "down" } });
  });
});

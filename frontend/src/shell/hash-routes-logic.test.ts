import { describe, expect, it } from "vitest";
import { parsePaneHash } from "./hash-routes-logic";

describe("pane links", () => {
  it("reads the pane id of #pane?id=..", () => {
    expect(parsePaneHash("#pane?id=%253")).toBe("%3");
    expect(parsePaneHash("pane?id=%2512&x=1")).toBe("%12");
    expect(parsePaneHash("#pane?id=remote:%253")).toBe("remote:%3");
  });

  it("ignores other links and junk ids", () => {
    for (const bad of ["", "#pane", "#pane?", "#pane?id=", "#panes?id=%253", "#files?id=%253",
      "#pane?id=%3Cscript%3E", "#pane?id=" + "a".repeat(65)]) {
      expect(parsePaneHash(bad), bad).toBeNull();
    }
  });
});

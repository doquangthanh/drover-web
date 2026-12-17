import { describe, expect, it } from "vitest";
import { fetchPlan, fileBody, openParams, safeRel } from "./doc-tabs-logic";

describe("doc tabs", () => {
  it("keeps paths inside the space", () => {
    expect(safeRel("src/app.ts")).toBe(true);
    for (const bad of ["", "/etc/passwd", "\\x", "C:/x", "a/../../b", "..", 5]) expect(safeRel(bad)).toBe(false);
  });

  it("opens with the default props", () => {
    expect(openParams("s1", "file", "src/app.ts")).toEqual({ space: "s1", kind: "file", props: { path: "src/app.ts" }, title: "app.ts" });
    expect(openParams("s1", "diff", "src/app.ts", "", true)).toEqual({ space: "s1", kind: "diff", props: { path: "src/app.ts", base: "HEAD" }, title: "app.ts (diff)", split: "right" });
    expect(openParams("s1", "diff", "a.ts", "main").props).toEqual({ path: "a.ts", base: "main" });
  });

  it("reads files and diffs with the existing RPCs", () => {
    expect(fetchPlan("file", { path: "a.ts" }, "s1", "/w")).toEqual({ method: "files.read", params: { space: "s1", path: "a.ts" } });
    expect(fetchPlan("diff", { path: "a.ts", base: "main" }, "s1", "/w")).toEqual({ method: "worktree.diff", params: { path: "/w", base: "main", file: "a.ts" } });
    expect(fetchPlan("diff", { path: "a.ts" }, "s1", "/w")?.params.base).toBe("HEAD");
    expect(fetchPlan("file", { path: "../x" }, "s1", "/w")).toBeNull();
    expect(fetchPlan("browser", { path: "a" }, "s1", "/w")).toBeNull();
  });

  it("says what a file read gave", () => {
    expect(fileBody({ text: "a\nb" })).toEqual({ type: "text", lines: ["a", "b"] });
    expect(fileBody({ text: "a\r\nb\n" })).toEqual({ type: "text", lines: ["a", "b"] }); // no empty line after the last newline
    expect(fileBody({ binary: true, size: 9 })).toEqual({ type: "note", text: "Binary file (9 bytes): not shown." });
    expect(fileBody({ error: "no such file" })).toEqual({ type: "error", text: "no such file" });
    expect(fileBody({})).toEqual({ type: "note", text: "This file has no text to show." });
    expect(fileBody(null).type).toBe("error");
  });
});

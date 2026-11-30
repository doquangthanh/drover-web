import { describe, expect, it } from "vitest";
import { draftHint, errorText, prParams, subjectWarning } from "./git-ai-logic";

describe("subjectWarning", () => {
  it("is quiet for a short first line, even with a long body", () => {
    expect(subjectWarning("fix: a bug\n\n" + "x".repeat(300))).toBeNull();
    expect(subjectWarning("x".repeat(72))).toBeNull();
  });
  it("warns about a long first line", () => {
    expect(subjectWarning("x".repeat(80))).toContain("80 characters");
  });
});

describe("prParams", () => {
  it("trims and keeps title and body", () => {
    expect(prParams("  Add x ", "\n## Summary\n")).toEqual({ title: "Add x", body: "## Summary" });
  });
  it("sends nothing for an empty title, so gh fills it", () => {
    expect(prParams("  ", "body")).toEqual({});
  });
});

describe("hints and errors", () => {
  it("explains why Draft is off", () => {
    expect(draftHint(true)).toBeNull();
    expect(draftHint(false)).toMatch(/Claude Code/);
    expect(draftHint(null)).toMatch(/Checking/);
  });
  it("turns anything into text", () => {
    expect(errorText(new Error("boom"))).toBe("boom");
    expect(errorText("x")).toBe("x");
  });
});

import { describe, expect, it } from "vitest";
import { failingChecks, formatCheckFailure, formatComment, formatFeedback, tailOutput, type PrFeedback } from "./agent-text-logic";

const fb: PrFeedback = {
  pr: { number: 7, url: "https://gh/pr/7" },
  checks: [
    { name: "build", state: "failing", link: "https://ci/1" },
    { name: "lint", state: "passing", link: "" },
    { name: "e2e", state: "pending", link: "" },
  ],
  comments: [{ path: "src/a.py", line: 12, author: "rev", body: "Please\n rename   this", outdated: false }],
};

describe("tailOutput", () => {
  it("keeps the last lines and caps the size", () => {
    const many = Array.from({ length: 200 }, (_, i) => `line ${i}`).join("\n");
    const out = tailOutput(many).split("\n");
    expect(out.length).toBe(60);
    expect(out[out.length - 1]).toBe("line 199");
    expect(tailOutput("x".repeat(9000)).length).toBeLessThanOrEqual(4001);
  });
});

describe("formatCheckFailure", () => {
  it("names the check, its command and the output", () => {
    const t = formatCheckFailure("tests", ["npm", "test"], "boom\n");
    expect(t).toContain('"tests" (npm test) failed');
    expect(t).toContain("```\nboom\n```");
    expect(t.endsWith("Please fix it.\n")).toBe(true);
  });
});

describe("PR feedback text", () => {
  it("lists only failing checks and the unresolved comments", () => {
    expect(failingChecks(fb.checks).map((c) => c.name)).toEqual(["build"]);
    const t = formatFeedback(fb);
    expect(t).toContain("pull request #7 (https://gh/pr/7)");
    expect(t).toContain('- CI check "build" is failing: https://ci/1');
    expect(t).toContain("- src/a.py:12 (@rev): Please rename this");
    expect(t).not.toContain("lint");
  });
  it("is empty when there is nothing to fix", () => {
    expect(formatFeedback({ ...fb, checks: [fb.checks[1]!], comments: [] })).toBe("");
  });
  it("handles comments without a line, author or path, and clips long bodies", () => {
    expect(formatComment({ path: "", line: 0, author: "", body: "hi", outdated: true })).toBe("(general) [outdated]: hi");
    expect(formatComment({ path: "a", line: 0, author: "x", body: "y".repeat(900), outdated: false }).length).toBeLessThan(640);
  });
});

import { describe, expect, it } from "vitest";
import type { ChatItem } from "../chat/chat-types";
import { agentFileOf } from "./follow-agent-file";

const tool = (name: string, input: Record<string, unknown>): ChatItem =>
  ({ id: "1", kind: "tool", name, input, status: "running", result: null, is_error: false });

describe("agentFileOf", () => {
  it("returns the file of Read/Edit/Write/NotebookEdit", () => {
    expect(agentFileOf(tool("Edit", { file_path: "/a/b.ts" }))).toBe("/a/b.ts");
    expect(agentFileOf(tool("Read", { file_path: "/a/c.ts" }))).toBe("/a/c.ts");
    expect(agentFileOf(tool("NotebookEdit", { notebook_path: "/a/n.ipynb" }))).toBe("/a/n.ipynb");
  });
  it("ignores other tools and missing paths", () => {
    expect(agentFileOf(tool("Grep", { path: "/a" }))).toBeNull();
    expect(agentFileOf(tool("Edit", {}))).toBeNull();
    expect(agentFileOf({ id: "2", kind: "text", text: "x" })).toBeNull();
  });
});

// An agent that reads or edits a file makes the Files view of its space show that file (the view itself is not switched).
import { useStore } from "../core/store";
import type { Chat, ChatItem } from "../chat/chat-types";
import { expandFolders, parentFolders, patchFileUi } from "./files-store";
import { toSpacePath } from "./path-refs";

const FILE_TOOLS = new Set(["Read", "Edit", "Write", "MultiEdit", "NotebookEdit"]);

/** The file a tool call works on, or null for other tools. */
export function agentFileOf(item: ChatItem): string | null {
  if (item.kind !== "tool" || !FILE_TOOLS.has(item.name)) return null;
  const p = item.input.file_path ?? item.input.notebook_path;
  return typeof p === "string" && p ? p : null;
}

export function followAgentFile(chat: Chat | undefined, item: ChatItem): void {
  const path = agentFileOf(item);
  if (!path || !chat?.space_id) return;
  const space = useStore.getState().spaceById.get(chat.space_id);
  const rel = space && toSpacePath(path, chat.cwd, space.cwd);
  if (!space || !rel) return;
  expandFolders(space.id, parentFolders(rel));
  patchFileUi(space.id, { file: rel, tab: "file", stage: "file" });
}

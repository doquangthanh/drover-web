// Paste a text into an agent of the space's prompt (no Enter), as Alt+S does for a code selection.
import type { Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { toast } from "../core/toast-store";
import { asPaste, pickAgentPane } from "../files/send-to-agent-logic";
import { sendToPane } from "../terminals/terminal-registry";

export function sendTextToAgent(space: Space, text: string, what: string): void {
  const s = useStore.getState();
  const pane = pickAgentPane(s.panes, space.id, s.ui.focusedPane);
  if (!pane) { toast("No agent in this space", "Run claude, codex… in a terminal first."); return; }
  sendToPane(pane.id, asPaste(text));
  toast(`Sent to ${pane.name || pane.title || pane.kind || "agent"}`, what);
}

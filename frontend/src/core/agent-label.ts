import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Pane } from "./protocol-types";
import { useStore } from "./store";

interface Label { topic?: string; manual?: string }
const labels = create(persist(() => ({ entries: {} as Record<string, Label> }), { name: "drover-agent-labels" }));
const keyOf = (p: Pane) => [p.machine, p.space_id, p.id, p.created_at].join("|");
const generic = /^(?:shell|claude(?: code)?|codex|gemini|opencode|agent)(?:-\d+)?$/i;

function update(p: Pane, patch: Label) {
  const key = keyOf(p);
  labels.setState(s => ({ entries: { ...s.entries, [key]: { ...s.entries[key], ...patch } } }));
}

export function recordAgentPrompt(paneId: string, line: string) {
  const p = useStore.getState().paneById.get(paneId);
  if (!p || !p.kind || p.kind === "shell" || !generic.test(p.name ?? "") || labels.getState().entries[keyOf(p)]?.manual) return;
  const match = line.trim().match(/^[❯›>»]\s+(.+)/u);
  if (!match) return;
  const text = match[1].trim().replace(/^(?:please|hãy|vui lòng)\s+/i, "");
  if (text.length < 5 || /^[\/!@]/.test(text) || /^(?:yes|continue|ok|tiếp đi|tiếp tục|keep going|đồng ý)[.! ]*$/i.test(text)) return;
  const words = text.split(/\s+/).slice(0, 10).join(" ");
  update(p, { topic: Array.from(words).slice(0, 58).join("") });
}

export function lockAgentLabel(pane: Pane | undefined, name: string) {
  if (pane) update(pane, { manual: name });
}

export function useAgentLabel(p: Pane | undefined, tabName?: string) {
  const saved = labels(s => p && s.entries[keyOf(p)]);
  if (!p) return tabName;
  if (tabName && !generic.test(tabName)) return tabName;
  if (p.name && !generic.test(p.name)) return p.name;
  if (saved?.manual) return saved.manual;
  if (!p.kind || p.kind === "shell") return tabName ?? p.name;
  const title = p.title?.replace(/^[^\p{L}\p{N}]+/u, "").trim();
  const conversationTitle = title && !generic.test(title) && !/[\\/]/.test(title)
    && !/^(?:working|idle|thinking|running|ready|waiting|done|busy|loading)(?:[. …]*)$/i.test(title) ? title : "";
  const topic = p.summary || conversationTitle || saved?.topic;
  return topic ? Array.from(topic).slice(0, 58).join("") : tabName ?? p.name;
}

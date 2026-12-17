// The element picked in Design Mode, shown before it is sent: what it is, where its code is, and what to change.
import { useMemo } from "react";
import type { Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { pickAgentPane } from "../files/send-to-agent-logic";
import { sendPick } from "./browser-actions";
import { DEFAULT_BROWSER, patchBrowserUi, useBrowserUi } from "./browser-store";
import { sourceLine } from "./design-pick-logic";
import { PickExtrasRow } from "./pick-extras-row";

export function DesignPickBar({ space, uiKey = space.id }: { space: Space; uiKey?: string }) {
  const ui = useBrowserUi((s) => s.bySpace[uiKey]) ?? DEFAULT_BROWSER;
  const panes = useStore((s) => s.panes);
  const focused = useStore((s) => s.ui.focusedPane);
  const agent = useMemo(() => pickAgentPane(panes, space.id, focused), [panes, space.id, focused]);
  const pick = ui.pick;
  if (!pick) return null;
  const cancel = () => patchBrowserUi(uiKey, { pick: null, extras: null, note: "" });
  const where = sourceLine(pick.source) ?? pick.selector;
  return (
    <div className="bw-pick">
      <div className="row bw-pick-head">
        <code>{`<${pick.name}>`}</code>
        <span className="meta bw-where" title={where}>{where}</span>
        <span className="grow" />
        <span className="meta">{pick.rect.width}×{pick.rect.height}</span>
      </div>
      {ui.extras ? <PickExtrasRow space={uiKey} extras={ui.extras} include={ui.include} /> : null}
      <textarea autoFocus rows={2} value={ui.note} placeholder="What should change? (optional) · Enter sends, Shift+Enter new line, Esc cancels"
        onChange={(e) => patchBrowserUi(uiKey, { note: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendPick(space, undefined, uiKey); }
          else if (e.key === "Escape") { e.preventDefault(); cancel(); }
        }} />
      <div className="row">
        <button className="btn pri sm" disabled={!agent} onClick={() => sendPick(space, undefined, uiKey)}>
          {agent ? `Send to ${agent.name || agent.title || agent.kind || "agent"}` : "No agent in this space"}
        </button>
        <button className="btn sm" onClick={cancel}>Cancel</button>
        <span className="meta">The text goes into the agent's prompt; you press Enter there.</span>
      </div>
    </div>
  );
}

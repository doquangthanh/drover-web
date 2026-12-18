// The element picked in Design Mode, shown before it is sent: what it is, where its code is, and what to change.
import { openFileAt } from "../files/open-from-terminal";
import { toSpacePath } from "../files/path-refs";
import { Icon } from "../ui/atoms/icon";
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
  const location = sourceLine(pick.source);
  const path = pick.source.file && toSpacePath(pick.source.file, space.cwd, space.cwd);
  const components = [...pick.source.components].reverse().join(" › ");
  return (
    <div className="bw-pick">
      <div className="row bw-pick-head">
        <Icon name="edit" /><strong className="trunc">{pick.source.components[0] || pick.tag}</strong>
        <code className="trunc" title={pick.selector}>{pick.selector}</code>
        <span className="grow" /><small>{pick.rect.width} × {pick.rect.height}</small>
        <button className="ibtn" aria-label="Dismiss selection" onClick={cancel}><Icon name="close" /></button>
      </div>
      {components && <small className="bw-components">{components}</small>}
      {location && (path ? <button className="bw-source" onClick={() => openFileAt(space, path, pick.source.line ?? undefined, pick.source.column ?? undefined)}>
        <Icon name="folder" />{location}</button> : <code className="bw-components">{location}</code>)}
      {!location && <small className="bw-components">Search in code · {pick.lookup?.[0] || pick.text.slice(0, 90) || pick.selector}</small>}
      <textarea autoFocus rows={2} value={ui.note} aria-label="Requested change" placeholder="Describe the change…"
        onChange={(e) => patchBrowserUi(uiKey, { note: e.target.value })}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendPick(space, undefined, uiKey); }
          else if (e.key === "Escape") { e.preventDefault(); cancel(); }
        }} />
      {ui.extras && <details><summary>Attachments</summary><PickExtrasRow space={uiKey} extras={ui.extras} include={ui.include} /></details>}
      <div className="row">
        <button className="btn pri sm" disabled={!agent} onClick={() => sendPick(space, undefined, uiKey)}>
          {agent ? `Send to ${agent.name || agent.title || agent.kind || "agent"}` : "No agent in this space"}
        </button>

        <span className="meta">Review in the agent terminal before submitting.</span>
      </div>
    </div>
  );
}

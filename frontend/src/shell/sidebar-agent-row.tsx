import { useAgentLabel } from "../core/agent-label";
import { Icon } from "../ui/atoms/icon";
import { memo } from "react";
import type { Pane } from "../core/protocol-types";
import { ago } from "../core/format";
import { allActions } from "../actions/build-actions";
import { openContextMenu } from "../core/context-menu-store";
import { useRenaming } from "../core/inline-rename-store";
import { InlineNameInput } from "./inline-name-input";
import { KindIcon } from "../ui/atoms/kind-icon";
import { CheckMark } from "../ui/atoms/check-mark";
import { StateMark } from "../ui/atoms/state-mark";
import { reviewPane } from "../workspace/review-banner";

const rename = (id: string) => void allActions.rename({ paneId: id });
const close = (id: string) => void allActions.closePane({ paneId: id });

/** Hover buttons are spans, not buttons: a button cannot nest inside the row button. Mouse, Enter and Space all work. */
function RowTool({ label, onRun, children }: { label: string; onRun: () => void; children: React.ReactNode }) {
  return (
    <span className="sclose" role="button" tabIndex={0} title={label} aria-label={label}
      onClick={(e) => { e.stopPropagation(); onRun(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onRun(); } }}>{children}</span>
  );
}

/** One agent row; re-renders only when its pane object or focus flag changes.
 *  Click focus · double-click or F2 rename · Delete, middle-click or × close · right-click menu. */
export const SidebarAgentRow = memo(function SidebarAgentRow({ pane, on }: { pane: Pane; on: boolean }) {
  const label = useAgentLabel(pane);
  const key = `pane:${pane.id}`;
  const renaming = useRenaming((s) => s.key === key);
  return (
    <button data-key={key} className={`srow ${pane.state}` + (on ? " on" : "")} title={`${pane.command}\n${pane.cwd}`}
      onClick={() => allActions.focusPane(pane.id)}
      onDoubleClick={() => rename(pane.id)}
      onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} // no browser autoscroll on middle click
      onAuxClick={(e) => { if (e.button === 1) close(pane.id); }}
      onKeyDown={(e) => {
        if (e.key === "F2") { e.preventDefault(); rename(pane.id); }
        else if (e.key === "Delete") { e.preventDefault(); close(pane.id); }
      }}
      onContextMenu={(e) => openContextMenu(e, [
        { label: "Rename…", hint: "F2", run: () => rename(pane.id) },
        { label: "Restart and resume", run: () => allActions.restart({ paneId: pane.id }) },
        { label: "Zoom", run: () => allActions.zoom({ paneId: pane.id }) },
        { label: "Close agent", hint: "Del", danger: true, run: () => close(pane.id) },
      ])}>
      <KindIcon kind={pane.kind} />
      {renaming ? <InlineNameInput value={label ?? ""} onCommit={(n) => allActions.setPaneName(pane.id, n)} />
        : <span className="nm grow trunc">{label}{pane.summary && pane.summary !== label ? <span className="sum"> · {pane.summary}</span> : null}</span>}
      {pane.unread ? <span className="dot unread" title="unread" /> : null}
      <span className="t">{ago((pane.since || pane.created_at) as number)}</span>
      <CheckMark pane={pane} />
      {pane.state === "done" ? <span className="pill ok review-pill" role="button" tabIndex={0} title="Review what this agent changed"
        onClick={(e) => { e.stopPropagation(); reviewPane(pane.id); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); reviewPane(pane.id); } }}>Review</span> : null}
      <StateMark pane={pane} />
      <RowTool label={`Rename ${pane.name}`} onRun={() => rename(pane.id)}><Icon name="edit" /></RowTool>
      <RowTool label={`Close ${pane.name}`} onRun={() => close(pane.id)}><Icon name="close" /></RowTool>
    </button>
  );
});

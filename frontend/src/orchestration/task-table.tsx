// The tasks of a run, one row each: status, what it waits for, who works on it, what it reported.
import type { Pane } from "../core/protocol-types";
import { activeDispatch, clip, last, shortId, taskChip } from "./orch-logic";
import type { OrchSnapshot, OrchTask } from "./orch-types";
import { StateChip } from "./state-chip";

interface Props { tasks: OrchTask[]; snap: OrchSnapshot; panes: Pane[]; selected: string | null; onSelect: (id: string) => void }

export function TaskTable({ tasks, snap, panes, selected, onSelect }: Props) {
  if (!tasks.length) return <div className="or-card meta or-empty">No tasks yet. The coordinator adds them with `dr orchestration task-create`.</div>;
  const title = (id: string) => snap.tasks.find((t) => t.id === id)?.title ?? shortId(id);
  return (
    <div className="or-card or-scroll">
      <table className="or-table">
        <thead><tr><th>Task</th><th>Depends on</th><th>Status</th><th>Worker</th><th>Last result</th></tr></thead>
        <tbody>
          {tasks.map((t) => {
            const d = activeDispatch(t, snap.dispatches) ?? last(snap.dispatches.filter((x) => x.task === t.id));
            const pane = d?.pane ? panes.find((p) => p.id === d.pane) : undefined;
            const chip = taskChip(t, snap, panes);
            return (
              <tr key={t.id} className={t.id === selected ? "on" : ""} onClick={() => onSelect(t.id)}>
                <td><button className="or-link" onClick={(e) => { e.stopPropagation(); onSelect(t.id); }}>{t.title}</button><div className="meta mono">{shortId(t.id)}</div></td>
                <td className="meta">{t.deps.length ? t.deps.map(title).join(", ") : "none"}</td>
                <td><StateChip chip={chip} /></td>
                <td>{d ? <><div>{pane?.name ?? "(closed)"}</div><div className="meta mono">{d.agent}{d.worktree ? ` · ${clip(d.worktree.split("/").slice(-2).join("/"), 28)}` : ""}</div></> : <span className="meta">not started</span>}</td>
                <td className="or-result">{t.result?.outcome ? <><b className={t.result.outcome === "succeeded" ? "or-ok" : "or-bad"}>{t.result.outcome}</b> <span className="meta">{clip(t.result.summary ?? "", 90)}</span></> : <span className="meta">{t.result?.reason ?? "none yet"}</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

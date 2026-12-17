import { Icon } from "../ui/atoms/icon";
// One task in detail: its spec, what it depends on, every attempt (dispatch) with the worker's actions.
import type { Pane } from "../core/protocol-types";
import { keepOpen, openPane, readOutput, releaseWorker, retryTask, showPreamble, stopWorker, toggleBlocked } from "./orch-actions";
import { ago, shortId, taskChip } from "./orch-logic";
import type { OrchRun, OrchSnapshot, OrchTask } from "./orch-types";
import { StateChip } from "./state-chip";

interface Props { task: OrchTask; run: OrchRun; snap: OrchSnapshot; panes: Pane[]; onClose: () => void }

export function TaskPanel({ task, run, snap, panes, onClose }: Props) {
  const chip = taskChip(task, snap, panes), now = Date.now() / 1000;
  const dispatches = snap.dispatches.filter((d) => d.task === task.id).slice().reverse();
  const blocks = snap.tasks.filter((t) => t.deps.includes(task.id));
  const name = (id: string) => snap.tasks.find((t) => t.id === id)?.title ?? shortId(id);
  return (
    <aside className="or-panel" aria-label={`Task ${task.title}`}>
      <header className="or-panel-head">
        <div className="grow"><div className="meta mono">{shortId(task.id)}</div><h2>{task.title}</h2></div>
        <StateChip chip={chip} />
        <button className="ibtn" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="or-panel-body">
        <div><div className="meta">Spec</div><div className="or-spec">{task.spec || <span className="meta">no spec</span>}</div></div>
        <div className="or-facts">
          <div><div className="meta">Depends on</div>{task.deps.length ? task.deps.map(name).join(", ") : "none"}</div>
          <div><div className="meta">Blocks</div>{blocks.length ? blocks.map((t) => t.title).join(", ") : "none"}</div>
          <div><div className="meta">Attempts</div>{task.attempts} of 3</div>
        </div>
        <div className="meta">Dispatches</div>
        {!dispatches.length ? <div className="meta">No worker has started for this task.</div> : null}
        {dispatches.map((d) => {
          const alive = !!d.pane && panes.some((p) => p.id === d.pane);
          return (
            <div key={d.id} className={"or-disp" + (d.status === "active" ? " on" : "")}>
              <div className="or-disp-top"><b>Attempt {d.attempt}</b> <span className="meta">· {d.status}</span><span className="grow" /><span className="meta mono">{shortId(d.id)}</span></div>
              <div className="meta mono">{d.agent}{d.model ? ` · ${d.model}` : ""} · started {ago(now, d.started_at)}</div>
              <div className="or-actions">
                {alive ? <button className="btn sm" onClick={() => openPane(d.pane)}>Open pane</button> : null}
                {alive ? <button className="btn sm" onClick={() => readOutput(d)}>Read output</button> : null}
                {alive ? <button className="btn sm" onClick={() => keepOpen(d)}>{d.keep_open ? "Stop keeping open" : "Keep open"}</button> : null}
                {d.status === "active" ? <button className="btn sm danger" onClick={() => stopWorker(d)}>Stop</button>
                  : alive && !d.released ? <button className="btn sm" onClick={() => releaseWorker(d)}>Release</button> : null}
              </div>
            </div>
          );
        })}
        <button className="or-link" onClick={() => showPreamble(task)}>Show what the worker was told</button>
      </div>
      <footer className="or-panel-foot">
        {task.status === "failed" ? <button className="btn pri" onClick={() => retryTask(task, run, snap)}>Retry</button> : null}
        {["pending", "ready", "blocked"].includes(task.status) ? <button className="btn" onClick={() => toggleBlocked(task)}>{task.status === "blocked" ? "Unblock" : "Mark blocked"}</button> : null}
        <span className="grow" />
        <span className="meta">{task.status === "failed" ? "Retry needs a coordinator pane to place the worker" : ""}</span>
      </footer>
    </aside>
  );
}

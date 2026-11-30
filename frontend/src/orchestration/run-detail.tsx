// The selected run: objective and actions, what needs the user, the coordinator, the tasks, the graph and the mail.
import { useState } from "react";
import type { Pane } from "../core/protocol-types";
import { MailFeed } from "./mail-feed";
import { NeedsYouCard } from "./needs-you";
import { nudgeCoordinator, openPane, resetAll, setRunStatus, stopAll } from "./orch-actions";
import { needsYou, runState } from "./orch-logic";
import type { OrchRun, OrchSnapshot } from "./orch-types";
import { Dot, TONE_COLOR } from "./state-chip";
import { TaskGraph } from "./task-graph";
import { TaskTable } from "./task-table";

interface Props { run: OrchRun; snap: OrchSnapshot; panes: Pane[]; task: string | null; onTask: (id: string) => void }

export function RunDetail({ run, snap, panes, task, onTask }: Props) {
  const [menu, setMenu] = useState(false);
  const tasks = snap.tasks.filter((t) => t.run === run.id);
  const st = runState(run, snap, panes), needs = needsYou(run.id, snap, panes);
  const coord = run.coordinator ? panes.find((p) => p.id === run.coordinator) : undefined;
  const live = snap.dispatches.some((d) => d.run === run.id && d.status === "active");
  return (
    <div className="or-detail-main">
      <div className="or-head">
        <div className="or-head-text">
          <div className="or-title"><h1>{run.objective.split("\n")[0]}</h1><span className="or-badge" style={{ color: TONE_COLOR[st.tone] }}>{st.label}</span><span className="meta mono">{run.id.slice(0, 12)}</span></div>
          {run.objective.includes("\n") ? <p className="meta or-objective">{run.objective}</p> : null}
        </div>
        <div className="or-actions">
          <button className="btn" disabled={!coord} onClick={() => nudgeCoordinator(run)} title={coord ? "Ask the coordinator to check its inbox" : "No coordinator agent is running"}>Nudge coordinator</button>
          <button className="btn" disabled={run.status !== "active" && !live} onClick={() => stopAll(run, snap)}>Stop all</button>
          <span className="or-menu">
            <button className="btn" aria-label="More actions" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
            {menu ? (
              <div className="or-menu-list" role="menu" onClick={() => setMenu(false)}>
                {run.status === "active" ? <button role="menuitem" onClick={() => setRunStatus(run, "done")}>Mark run done</button> : <button role="menuitem" onClick={() => setRunStatus(run, "active")}>Reopen run</button>}
                {run.status === "active" ? <button role="menuitem" onClick={() => setRunStatus(run, "cancelled")}>Cancel run</button> : null}
                <button role="menuitem" onClick={resetAll}>Forget all tasks…</button>
              </div>
            ) : null}
          </span>
        </div>
      </div>
      <NeedsYouCard needs={needs} />
      <div className="or-card or-coord">
        {coord ? <Dot tone={coord.state === "blocked" ? "needs" : coord.state === "working" ? "working" : "pending"} /> : <Dot tone="pending" />}
        <div className="grow"><b>Coordinator</b> <span className="meta">{coord ? `· ${coord.name ?? coord.kind} · ${coord.state === "working" ? "working" : "ended its turn, wakes on the next mail"}` : "· not running"}</span></div>
        {coord ? <button className="btn sm" onClick={() => openPane(coord.id)}>Open pane</button> : null}
      </div>
      <TaskTable tasks={tasks} snap={snap} panes={panes} selected={task} onSelect={onTask} />
      <div className="or-two">
        <TaskGraph tasks={tasks} snap={snap} panes={panes} selected={task} onSelect={onTask} />
        <MailFeed run={run} />
      </div>
    </div>
  );
}

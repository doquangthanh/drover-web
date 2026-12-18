import { Icon } from "../ui/atoms/icon";
// Runs (experimental): one goal split into tasks that supervised worker agents do, with the mail between them.
import { useEffect, useMemo, useState } from "react";
import type { Pane } from "../core/protocol-types";
import { useStore } from "../core/store";
import { clearTopExtra, setTopExtra } from "../shell/top-extra-store";
import { openNewRun } from "./new-run-dialog";
import { enableOrchestration } from "./orch-actions";
import { runState, sortRuns } from "./orch-logic";
import { useOrchNav } from "./orch-store";
import { RunDetail } from "./run-detail";
import { RunList } from "./run-list";
import { TaskPanel } from "./task-panel";
import { useOrch, usePollUntilOn } from "./use-orch";

const NO_PANES: Pane[] = [];

function Note({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="view or-note-view"><div className="or-card or-pad"><h2>{title}</h2>{children}</div></div>;
}

function OffCard({ reload }: { reload: () => void }) {
  const [waiting, setWaiting] = useState(false);
  usePollUntilOn(waiting, reload);
  return (
    <Note title="Runs are off">
      <p className="meta">A run is one goal that a coordinator agent splits into tasks with dependencies; supervised worker agents do them in their own worktrees and report back. It is experimental, so it is off until you turn it on.</p>
      <button className="btn pri" disabled={waiting} onClick={async () => setWaiting(await enableOrchestration())}>{waiting ? "Turning on…" : "Turn on Runs"}</button>
      <p className="meta">This sets <span className="mono">orchestration.enabled = true</span> in settings.toml.</p>
    </Note>
  );
}

export default function OrchView() {
  const { mode, snap, error, reload } = useOrch();
  const panes = useStore((s) => s.panes) ?? NO_PANES;
  const nav = useOrchNav();
  useEffect(() => {
    if (mode !== "ready") return;
    setTopExtra("runs", { right: <button className="btn" onClick={openNewRun}><Icon name="plus" />New run</button> });
    return () => clearTopExtra("runs");
  }, [mode]);
  const sorted = useMemo(() => (snap ? sortRuns(snap.runs, (r) => runState(r, snap, panes)) : []), [snap, panes]);
  if (mode === "loading") return <div className="view meta">Loading…</div>;
  if (mode === "old") return <Note title="This drover-server is too old for Runs">Update drover-server, then open this view again.</Note>;
  if (mode === "off") return <OffCard reload={reload} />;
  if (mode === "error" || !snap) return <div className="view errtext">{error ?? "Could not read the runs."}</div>;
  const run = snap.runs.find((r) => r.id === nav.run) ?? sorted[0];
  const task = run ? snap.tasks.find((t) => t.id === nav.task && t.run === run.id) : undefined;
  return (
    <div className="or">
      <RunList snap={snap} panes={panes} selected={run?.id ?? null} onSelect={nav.setRun} onNew={openNewRun} />
      {run ? <RunDetail key={run.id} run={run} snap={snap} panes={panes} task={task?.id ?? null} onTask={nav.setTask} /> : <div className="or-detail-main meta">Start a run to see its tasks here.</div>}
      {run && task ? <TaskPanel task={task} run={run} snap={snap} panes={panes} onClose={() => nav.setTask(null)} /> : null}
    </div>
  );
}

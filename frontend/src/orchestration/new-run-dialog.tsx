// "New run": the objective, which agents run it, and where the workers work. Starts the coordinator in the chosen folder.
import { useState } from "react";
import { useStore } from "../core/store";
import { toast } from "../core/toast-store";
import { closeModal, openModal } from "../overlays/modal-store";
import { startRun } from "./orch-actions";
import { useOrchNav } from "./orch-store";

const AGENTS = ["claude", "codex"];

function Body() {
  const spaces = useStore((s) => s.spaces);
  const [objective, setObjective] = useState("");
  const [repo, setRepo] = useState(() => spaces.find((s) => s.id === useStore.getState().ui.spaceId)?.cwd ?? spaces[0]?.cwd ?? "");
  const [agent, setAgent] = useState("claude");
  const [worker, setWorker] = useState("claude");
  const [where, setWhere] = useState("new-child");
  const [busy, setBusy] = useState(false);
  const ok = objective.trim().length > 0 && repo.trim().length > 0 && !busy;
  const start = async () => {
    setBusy(true);
    const r = await startRun({ objective: objective.trim(), repo: repo.trim(), agent, worker_agent: worker, worktree: where });
    setBusy(false);
    if (!r) return;
    useOrchNav.getState().setRun(r.run);
    toast("Run started", "The coordinator is making a plan.");
    closeModal();
  };
  return (
    <>
      <div className="mhead"><h2>New run</h2></div>
      <div className="mbody">
        <label className="lab" htmlFor="or-obj">Objective</label>
        <textarea id="or-obj" className="in" rows={4} autoFocus value={objective} placeholder="What should get done?" onChange={(e) => setObjective(e.target.value)} />
        <span className="meta">The coordinator turns this into tasks with dependencies and starts a worker for each task that is ready.</span>
        <label className="lab" htmlFor="or-repo">Folder (the repo the work happens in)</label>
        <input id="or-repo" className="in mono" list="or-repos" value={repo} onChange={(e) => setRepo(e.target.value)} />
        <datalist id="or-repos">{spaces.map((s) => <option key={s.id} value={s.cwd}>{s.name}</option>)}</datalist>
        <div className="or-row">
          <div className="grow"><label className="lab" htmlFor="or-agent">Coordinator</label>
            <select id="or-agent" className="in" value={agent} onChange={(e) => setAgent(e.target.value)}>{AGENTS.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div className="grow"><label className="lab" htmlFor="or-worker">Workers</label>
            <select id="or-worker" className="in" value={worker} onChange={(e) => setWorker(e.target.value)}>{AGENTS.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div className="grow"><label className="lab" htmlFor="or-where">Where workers run</label>
            <select id="or-where" className="in" value={where} onChange={(e) => setWhere(e.target.value)}>
              <option value="new-child">A new worktree each</option><option value="current">In the folder itself</option></select></div>
        </div>
        <div className="meta or-note-box">Every permission prompt still comes to you. Nothing is pushed and no pull request is opened.</div>
      </div>
      <div className="mfoot">
        <span className="meta grow">Creates a run and starts the coordinator</span>
        <button className="btn" onClick={() => closeModal()}>Cancel</button>
        <button className="btn pri" disabled={!ok} onClick={start}>{busy ? "Starting…" : "Start run"}</button>
      </div>
    </>
  );
}

export const openNewRun = (): void => { openModal({ label: "New run", size: "wide", body: <Body /> }); };

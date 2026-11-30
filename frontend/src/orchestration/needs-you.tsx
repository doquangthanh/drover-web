// What waits for the user in a run: workers at a permission prompt, and gates (a decision that blocks a task).
import { useState } from "react";
import { openPane, resolveGate } from "./orch-actions";
import type { NeedsYou } from "./orch-logic";

function GateRow({ gate, task }: { gate: NeedsYou["gates"][number]["gate"]; task?: { title: string } }) {
  const [text, setText] = useState("");
  return (
    <div className="or-need">
      <span className="or-tag" style={{ color: "#b48ef0" }}>GATE</span>
      <span className="or-need-text">{task ? <><b>{task.title}</b> is blocked: </> : null}{gate.question}</span>
      {gate.options.length
        ? gate.options.map((o) => <button key={o} className="btn" onClick={() => resolveGate(gate.id, o)}>{o}</button>)
        : <>
          <input className="in or-gate-in" value={text} aria-label="Your decision" onChange={(e) => setText(e.target.value)} />
          <button className="btn" disabled={!text.trim()} onClick={() => resolveGate(gate.id, text.trim())}>Decide</button>
        </>}
    </div>
  );
}

export function NeedsYouCard({ needs }: { needs: NeedsYou }) {
  if (!needs.prompts.length && !needs.gates.length) return null;
  return (
    <div className="or-card or-needs" role="region" aria-label="Needs you">
      <div className="or-card-head"><span className="or-dot" style={{ background: "var(--blocked)" }} />Needs you</div>
      {needs.prompts.map(({ dispatch, task, pane }) => (
        <div className="or-need" key={dispatch.id}>
          <span className="or-tag" style={{ color: "var(--blocked)" }}>PROMPT</span>
          <span className="or-need-text"><b>{pane.name ?? "worker"}</b> works on <b>{task.title}</b> and waits at a permission prompt</span>
          <button className="btn pri" onClick={() => openPane(pane.id)}>Answer in pane</button>
        </div>
      ))}
      {needs.gates.map(({ gate, task }) => <GateRow key={gate.id} gate={gate} task={task} />)}
    </div>
  );
}

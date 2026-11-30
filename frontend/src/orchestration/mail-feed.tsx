// The mail the coordinator got (newest first): reports, questions, prompts the workers wait at, status lines.
import { useState } from "react";
import { useRpc } from "../views/use-rpc";
import { answerQuestion } from "./orch-actions";
import { ago, clip, shortId } from "./orch-logic";
import type { MsgKind, OrchMessage, OrchRun } from "./orch-types";

const KIND: Record<MsgKind, [string, string]> = {
  worker_done: ["WORKER_DONE", "var(--done)"], question: ["QUESTION", "var(--accent)"], escalation: ["ESCALATION", "var(--blocked)"],
  status: ["STATUS", "var(--dim)"], dispatch: ["DISPATCH", "var(--dim)"], answer: ["ANSWER", "var(--accent)"], heartbeat: ["HEARTBEAT", "var(--dim)"],
};

function Question({ m }: { m: OrchMessage }) {
  const [text, setText] = useState("");
  if (m.resolution) return <div className="meta">answered: {m.resolution}</div>;
  return (
    <div className="or-answers">
      {m.options.map((o) => <button key={o} className="btn" onClick={() => answerQuestion(m.id, o)}>{o}</button>)}
      <input className="in or-gate-in" value={text} placeholder="or write an answer" aria-label="Answer" onChange={(e) => setText(e.target.value)} />
      <button className="btn" disabled={!text.trim()} onClick={() => answerQuestion(m.id, text.trim())}>Answer</button>
      <span className="meta">the coordinator answers too</span>
    </div>
  );
}

export function MailFeed({ run }: { run: OrchRun }) {
  const stamp = `${run.unread}|${JSON.stringify(run.counts)}`;
  const mail = useRpc<{ messages: OrchMessage[] }>("orch.check", { run: run.id, mode: "all" }, [stamp]);
  const msgs = (mail.data?.messages ?? []).filter((m) => m.kind !== "answer" && m.kind !== "heartbeat").slice().reverse();
  const now = Date.now() / 1000;
  return (
    <div className="or-card">
      <div className="or-card-head"><span className="grow">Mail to the coordinator</span><span className="meta">{run.unread} unread</span></div>
      {mail.error ? <div className="errtext or-pad">{mail.error}</div> : null}
      {!msgs.length && !mail.error ? <div className="meta or-pad">Nothing yet. Workers report here when they finish, ask or wait at a prompt.</div> : null}
      {msgs.map((m) => {
        const [label, color] = KIND[m.kind];
        return (
          <div key={m.id} className="or-mail">
            <span className="or-unread" aria-label={m.handled ? "read" : "unread"} style={{ visibility: m.handled ? "hidden" : "visible" }} />
            <div className="grow">
              <div><b className="or-kind" style={{ color }}>{label}</b> <span className="meta">{m.task_id ? shortId(m.task_id) + " · " : ""}{ago(now, m.at)}</span></div>
              {m.kind === "worker_done" && m.outcome ? <div><b className={m.outcome === "succeeded" ? "or-ok" : "or-bad"}>{m.outcome}</b> {clip(m.body, 240)}</div> : <div className="or-body">{clip(m.body || m.subject, 400)}</div>}
              {m.files.length ? <div className="meta mono">{m.files.join(", ")}</div> : null}
              {m.kind === "question" ? <Question m={m} /> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Changes view: what the branch's pull request still needs (failing CI checks, unresolved review comments), read with
// `gh` by the daemon on request, each one sendable to an agent.
import { useState } from "react";
import type { Space } from "../core/protocol-types";
import { errorToast } from "../core/toast-store";
import { failingChecks, formatCheck, formatComment, formatFeedback, type PrFeedback } from "./agent-text-logic";
import { sendTextToAgent } from "./send-to-agent-text";
import type { Rpc } from "./use-changes-data";

export function PrFeedbackStrip({ space, rpc, path }: { space: Space; rpc: Rpc; path: string }) {
  const [data, setData] = useState<PrFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setBusy(true);
    setError(null);
    rpc<PrFeedback>("git.pr_feedback", { path }).then(setData, (e: Error) => { setData(null); setError(e.message); }).finally(() => setBusy(false));
  };
  const all = data ? formatFeedback(data) : "";
  const checks = data ? failingChecks(data.checks) : [];
  const send = (text: string, what: string) => { try { sendTextToAgent(space, text, what); } catch (e) { errorToast(e); } };

  return (
    <div className="chk">
      <div className="chkrow">
        <span className="meta">Pull request</span>
        {data ? <a className="meta" href={data.pr.url} target="_blank" rel="noreferrer">{`#${data.pr.number}`}</a> : null}
        {data && !all ? <span className="meta">Nothing to fix</span> : null}
        <span className="grow" />
        {all ? <button className="btn pri" onClick={() => send(all, `PR #${data!.pr.number} feedback`)}>Send all to agent</button> : null}
        <button className="btn" disabled={busy} onClick={load}>{busy ? "Reading…" : data ? "Refresh" : "Load feedback"}</button>
      </div>
      {error ? <div className="meta" role="alert" style={{ color: "var(--error)" }}>{error}</div> : null}
      {checks.map((c) => (
        <div className="chkrow" key={c.name}>
          <span className="chkstep failed"><span>✗</span> {c.name}</span>
          {c.link ? <a className="meta" href={c.link} target="_blank" rel="noreferrer">open</a> : null}
          <span className="grow" />
          <button className="btn" onClick={() => send(formatCheck(c) + "\n", c.name)}>Send</button>
        </div>
      ))}
      {(data?.comments ?? []).map((c, i) => (
        <div className="chkrow" key={i}>
          <span className="mono trunc grow" title={formatComment(c)}>{formatComment(c)}</span>
          <button className="btn" onClick={() => send(formatComment(c) + "\n", c.path || "comment")}>Send</button>
        </div>
      ))}
    </div>
  );
}

// Commit and "Push & open PR" dialogs. Each has a Draft button that asks the daemon (git.draft_*) to write the text with
// the user's own claude; the text stays editable and nothing is committed or pushed until the user confirms.
import { useEffect, useRef, useState } from "react";
import { closeModal, openModal } from "../overlays/modal-store";
import { draftHint, errorText, prParams, subjectWarning } from "./git-ai-logic";
import type { Rpc } from "./use-changes-data";

/** Draft state for one dialog: asks if drafting works here, runs one draft at a time, drops late or cancelled replies. */
function useDraft(rpc: Rpc, path: string) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);       // a newer start or a cancel makes older replies stale
  const live = useRef(true);
  const busyRef = useRef(false);

  const stop = () => {
    run.current++;
    if (busyRef.current) rpc("git.draft_cancel", { path }).catch(() => {});
    busyRef.current = false;
    setBusy(false);
  };
  useEffect(() => {
    rpc<{ available: boolean }>("git.draft_available", {}).then((r) => live.current && setAvailable(r.available), () => live.current && setAvailable(false));
    return () => { live.current = false; if (busyRef.current) rpc("git.draft_cancel", { path }).catch(() => {}); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function start<T>(method: string, params: Record<string, unknown>, apply: (r: T) => void) {
    const id = ++run.current;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    rpc<T>(method, params).then(
      (r) => { if (live.current && id === run.current) apply(r); },
      (e) => { if (live.current && id === run.current) setError(errorText(e)); },
    ).finally(() => { if (live.current && id === run.current) { busyRef.current = false; setBusy(false); } });
  }
  return { available, busy, error, start, stop, hint: draftHint(available) };
}

type Draft = ReturnType<typeof useDraft>;

function DraftButton({ d, onDraft }: { d: Draft; onDraft: () => void }) {
  return d.busy
    ? <button className="btn" onClick={d.stop}><span className="spin" /> Cancel draft</button>
    : <button className="btn" disabled={!!d.hint} title={d.hint ?? "Write this with Claude from your changes; you can edit it"} onClick={onDraft}>✨ Draft</button>;
}

function CommitBody({ rpc, path, done }: { rpc: Rpc; path: string; done: (v: string | null) => void }) {
  const [text, setText] = useState("");
  const d = useDraft(rpc, path);
  const warn = subjectWarning(text);
  const ok = text.trim().length > 0;
  return (
    <>
      <div className="mhead"><h2>Commit</h2></div>
      <div className="mbody">
        <label className="lab" htmlFor="gai-msg">Commit message (everything changed is committed)</label>
        <textarea id="gai-msg" className="in" rows={6} autoFocus value={text} disabled={d.busy} placeholder="Message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && ok) done(text.trim()); }} />
        {warn ? <div className="meta">{warn}</div> : null}
        {d.error ? <div className="meta" role="alert" style={{ color: "var(--err, #e5534b)" }}>{d.error}</div> : null}
      </div>
      <div className="mfoot">
        <DraftButton d={d} onDraft={() => d.start<{ message: string }>("git.draft_commit", { path }, (r) => setText(r.message))} />
        <span className="grow" />
        <button className="btn" onClick={() => done(null)}>Cancel</button>
        <button className="btn pri" disabled={!ok || d.busy} onClick={() => done(text.trim())}>Commit</button>
      </div>
    </>
  );
}

function PrBody({ rpc, path, base, done }: { rpc: Rpc; path: string; base: string; done: (v: { title?: string; body?: string } | null) => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const d = useDraft(rpc, path);
  const draft = () => d.start<{ title: string; body: string }>("git.draft_pr", { path, base }, (r) => { setTitle(r.title); setBody(r.body); });
  const asked = useRef(false);
  useEffect(() => { if (d.available && !asked.current) { asked.current = true; draft(); } }, [d.available]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="mhead"><h2>Push &amp; open PR</h2></div>
      <div className="mbody">
        <label className="lab" htmlFor="gai-title">Title</label>
        <input id="gai-title" className="in" value={title} disabled={d.busy} onChange={(e) => setTitle(e.target.value)}
          placeholder="Leave empty to let gh fill it from the commits" />
        <label className="lab" htmlFor="gai-body">Description</label>
        <textarea id="gai-body" className="in" rows={10} value={body} disabled={d.busy} onChange={(e) => setBody(e.target.value)} />
        {d.error ? <div className="meta" role="alert" style={{ color: "var(--err, #e5534b)" }}>{d.error}</div> : null}
      </div>
      <div className="mfoot">
        <DraftButton d={d} onDraft={draft} />
        <span className="grow" />
        <button className="btn" onClick={() => done(null)}>Cancel</button>
        <button className="btn pri" disabled={d.busy} onClick={() => done(prParams(title, body))}>Push &amp; create PR</button>
      </div>
    </>
  );
}

function ask<T>(label: string, body: (done: (v: T | null) => void) => React.ReactNode, size = "wide"): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    let id = 0;
    const done = (v: T | null) => { if (!settled) { settled = true; closeModal(id); resolve(v); } };
    id = openModal({ label, size, body: body(done), onClose: () => done(null) }).id;
  });
}

/** The message to commit with, or null when cancelled. */
export const commitMessageDialog = (rpc: Rpc, path: string) =>
  ask<string>("Commit", (done) => <CommitBody rpc={rpc} path={path} done={done} />);

/** Title/body for the PR (both missing = let gh fill them), or null when cancelled. */
export const prDialog = (rpc: Rpc, path: string, base: string) =>
  ask<{ title?: string; body?: string }>("Push and open PR", (done) => <PrBody rpc={rpc} path={path} base={base} done={done} />);

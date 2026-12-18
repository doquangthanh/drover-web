// "Add a machine" form (SSH target, install, test). All state is local, so machine status events never disturb typing.
import { useState, type ReactNode } from "react";
import { conn } from "../core/connection";
import { toast } from "../core/toast-store";

type Log = { kind: "busy"; text: string } | { kind: "steps"; steps: string[]; error?: string } | { kind: "error"; text: string } | null;

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label className="lab" htmlFor={id}>{label}</label>{children}
      {hint ? <div className="meta" style={{ marginTop: 4 }}>{hint}</div> : null}
    </div>
  );
}

export function MachineAddForm({ onDone }: { onDone: () => void }) {
  const [alias, setAlias] = useState("");
  const [target, setTarget] = useState("");
  const [port, setPort] = useState("22");
  const [key, setKey] = useState("");
  const [install, setInstall] = useState(false);
  const [log, setLog] = useState<Log>(null);
  const params = () => ({ alias: alias.trim(), target: target.trim(), port: Number(port) || 22, key: key.trim() });

  const test = async () => {
    setLog({ kind: "busy", text: "Testing SSH…" });
    try {
      const r = await conn.rpc("machine.test", params());
      setLog({ kind: "steps", steps: r.steps, error: r.ok ? undefined : r.error });
    } catch (e) { setLog({ kind: "error", text: (e as Error).message }); }
  };
  const add = async () => {
    setLog({ kind: "busy", text: install ? "Installing dr and connecting…" : "Adding…" });
    try {
      await conn.rpc("machine.add", { ...params(), install });
      toast(`Added ${alias.trim()}`);
      onDone();
    } catch (e) { setLog({ kind: "error", text: (e as Error).message }); }
  };

  return (
    <form className="machine-form" onSubmit={e => { e.preventDefault(); if (log?.kind !== "busy") void add(); }}>

      <fieldset disabled={log?.kind === "busy"}>
        <Field id="m-a" label="Name"><input className="in" id="m-a" autoFocus required placeholder="vps-2" value={alias} onChange={(e) => setAlias(e.target.value)} /></Field>
        <Field id="m-h" label="SSH target">
          <input className="in mono" id="m-h" required placeholder="user@host" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
        <details><summary>SSH options</summary>
        <div className="row">
          <div style={{ width: 90 }}><Field id="m-p" label="Port"><input className="in" id="m-p" type="number" min="1" max="65535" value={port} onChange={(e) => setPort(e.target.value)} /></Field></div>
          <div className="grow"><Field id="m-k" label="Key file">
            <input className="in mono" id="m-k" placeholder="Use ssh-agent / default keys" value={key} onChange={(e) => setKey(e.target.value)} />
          </Field></div>
        </div>
        <label className="ck"><input type="checkbox" checked={install} onChange={(e) => setInstall(e.target.checked)} />Install dr there if missing (Linux/macOS)</label>
        </details>
        <div className="box" hidden={!log}>
          {log?.kind === "busy" ? <div className="row"><span className="spin" />{log.text}</div> : null}
          {log?.kind === "steps" ? <>{log.steps.map((s, i) => <div key={i}>{"✓ " + s}</div>)}{log.error ? <div className="errtext">{log.error}</div> : null}</> : null}
          {log?.kind === "error" ? <div className="errtext">{log.text}</div> : null}
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" disabled={!target.trim() || !alias.trim() || (port !== "" && (+port < 1 || +port > 65535))} onClick={test}>Test SSH</button><button type="submit" className="btn pri" disabled={!alias.trim() || !target.trim()}>Add</button>
        </div>
      </fieldset>
    </form>
  );
}

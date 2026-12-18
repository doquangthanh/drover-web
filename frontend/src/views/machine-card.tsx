// Connection card of one remote machine (and the fixed "This computer" card).
import { confirmBox } from "../overlays/modal-dialogs";
import { conn } from "../core/connection";
import type { Machine } from "../core/protocol-types";
import { errorToast } from "../core/toast-store";
import { hooks } from "../actions/feature-hooks";
import { Icon } from "../ui/atoms/icon";

function StatusPill({ m }: { m: Machine }) {
  if (m.status === "connected") return <span className="pill ok">{m.latency_ms != null ? `${m.latency_ms} ms` : "Connected"}</span>;
  if (m.status === "connecting") return <span className="pill info">Connecting</span>;
  return <span className="pill bad">{m.status === "retrying" ? "Retrying" : "Unreachable"}</span>;
}

export function LocalCard() {
  return <div className="machine-entry">
    <Icon name="monitor" /><b className="grow">This computer</b><span className="pill ok">Connected</span>
  </div>;
}

export function MachineCard({ m }: { m: Machine }) {
  async function remove() {
    if (await confirmBox("Remove machine?", m.alias, "Remove", true)) {
      await conn.rpc("machine.remove", { alias: m.alias }).catch(errorToast);
    }
  }
  return <div className="machine-entry">
    <Icon name="server" />
    <div className="grow machine-identity"><b>{m.alias}</b><small>{String(m.target ?? "")}</small></div>
    <StatusPill m={m} />
    {m.status === "connected" && <button className="ibtn" title="New agent here" aria-label={`New agent on ${m.alias}`}
      onClick={() => hooks.openNewAgent({ machine: m.alias })}><Icon name="plus" /></button>}
    <button className="ibtn" title="Remove machine" aria-label={`Remove ${m.alias}`} onClick={remove}><Icon name="close" /></button>
    {m.error && m.status !== "connected" && <small className="machine-error">{String(m.error)}</small>}
  </div>;
}

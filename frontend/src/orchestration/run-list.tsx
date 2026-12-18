import { Icon } from "../ui/atoms/icon";
// Left column of the Runs view: every run with its roll-up state.
import type { Pane } from "../core/protocol-types";
import { runState, sortRuns } from "./orch-logic";
import type { OrchSnapshot } from "./orch-types";
import { Dot, TONE_COLOR } from "./state-chip";

interface Props { snap: OrchSnapshot; panes: Pane[]; selected: string | null; onSelect: (id: string) => void; onNew: () => void }

export function RunList({ snap, panes, selected, onSelect, onNew }: Props) {
  const stateOf = (r: (typeof snap.runs)[number]) => runState(r, snap, panes);
  const runs = sortRuns(snap.runs, stateOf);
  return (
    <section className="or-list" aria-label="Runs">
      <button className="btn" onClick={onNew}><Icon name="plus" />New run</button>
      {runs.length === 0 ? <div className="meta or-empty">No runs yet. A run is one goal that a coordinator agent splits into tasks for worker agents.</div> : null}
      {runs.map((r) => {
        const st = stateOf(r);
        return (
          <button key={r.id} className={"or-run" + (r.id === selected ? " on" : "")} onClick={() => onSelect(r.id)} aria-current={r.id === selected}>
            <span className="or-run-top"><Dot tone={st.tone} /><span className="or-run-title">{r.objective}</span></span>
            <span className="meta" style={{ color: st.tone === "needs" ? TONE_COLOR.needs : undefined }}>{st.line}</span>
          </button>
        );
      })}
    </section>
  );
}

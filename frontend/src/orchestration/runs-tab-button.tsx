// "Runs" in the top bar, with how many things wait for you when the feature is on.
import { allActions } from "../actions/build-actions";
import { useStore } from "../core/store";
import { totalNeedsYou } from "./orch-logic";
import type { OrchSnapshot } from "./orch-types";

export function RunsTabButton() {
  const snap = useStore((s) => s.raw.orch as OrchSnapshot | undefined);
  const on = useStore((s) => (s.raw.orchestration as { enabled?: boolean } | undefined)?.enabled === true);
  const panes = useStore((s) => s.panes);
  const n = on ? totalNeedsYou(snap ?? null, panes) : 0;
  return (
    <button className="pb wide" onClick={() => allActions.show("runs")}>
      Runs{n ? <span className="or-count" aria-label={`${n} need you`}>{n}</span> : null}
    </button>
  );
}

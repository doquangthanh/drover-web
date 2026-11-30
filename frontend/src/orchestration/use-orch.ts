// The orchestration state for the Runs view: live from the `orch` events, with one RPC at the start that also tells
// whether the feature is switched off or the daemon is too old to have it.
import { useEffect } from "react";
import { useStore } from "../core/store";
import { useRpc } from "../views/use-rpc";
import type { OrchSnapshot } from "./orch-types";

export type OrchMode = "loading" | "ready" | "off" | "old" | "error";

export function useOrch(): { mode: OrchMode; snap: OrchSnapshot | null; error: string | null; reload: () => void } {
  const live = useStore((s) => s.raw.orch as OrchSnapshot | undefined);
  const first = useRpc<OrchSnapshot>("orch.state", {}, []);
  const err = first.error;
  let mode: OrchMode = "ready";
  if (err?.startsWith("Orchestration is off")) mode = "off";
  else if (err && /unknown method/i.test(err)) mode = "old";
  else if (err) mode = "error";
  else if (first.loading && !first.data) mode = "loading";
  return { mode, snap: mode === "ready" ? (live ?? first.data) : null, error: err, reload: first.reload };
}

/** After switching the feature on the daemon reloads its settings within 2 s: ask again until it answers. */
export function usePollUntilOn(active: boolean, reload: () => void): void {
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(reload, 1200);
    const stop = window.setTimeout(() => window.clearInterval(timer), 10000);
    return () => { window.clearInterval(timer); window.clearTimeout(stop); };
  }, [active, reload]);
}

// What the buttons of the Runs view do: one RPC each, errors as toasts.
import { allActions } from "../actions/build-actions";
import { conn } from "../core/connection";
import { errorToast, toast } from "../core/toast-store";
import { confirmBox } from "../overlays/modal-dialogs";
import { openModal } from "../overlays/modal-store";
import { activeDispatch, last, setTomlBool } from "./orch-logic";
import type { OrchDispatch, OrchRun, OrchSnapshot, OrchTask } from "./orch-types";

const quiet = <T,>(p: Promise<T>): Promise<T | undefined> => p.catch((e) => { errorToast(e); return undefined; });

export const openPane = (paneId: string | null | undefined): void => { if (paneId) allActions.focusPane(paneId); };

export async function nudgeCoordinator(run: OrchRun): Promise<void> {
  if (!run.coordinator) return void toast("No coordinator", "This run has no coordinator agent to wake.");
  const r = await quiet(conn.rpc("pane.prompt", { pane: run.coordinator, text: `Check your orchestration inbox and continue: dr orchestration check --run ${run.id}` }));
  if (r) toast("Nudged the coordinator");
}

export async function stopAll(run: OrchRun, snap: OrchSnapshot): Promise<void> {
  const live = snap.dispatches.filter((d) => d.run === run.id && d.status === "active");
  const ok = await confirmBox("Stop this run?", `${live.length} running worker${live.length === 1 ? "" : "s"} will be stopped and the run cancelled. Finished work stays in its worktrees.`, "Stop all", true);
  if (!ok) return;
  for (const d of live) await quiet(conn.rpc("orch.worker_stop", { dispatch: d.id }));
  await quiet(conn.rpc("orch.run_set_status", { run: run.id, status: "cancelled" }));
}

export const setRunStatus = (run: OrchRun, status: "done" | "cancelled" | "active") => quiet(conn.rpc("orch.run_set_status", { run: run.id, status }));

export async function resetAll(): Promise<void> {
  const ok = await confirmBox("Forget all tasks?", "Tasks, workers and gates of every run are removed (messages stay). Refused while a worker is running. This cannot be undone.", "Forget", true);
  if (ok) await quiet(conn.rpc("orch.reset", { scope: "tasks" }));
}

export const answerQuestion = (message: string, answer: string) => quiet(conn.rpc("orch.answer", { message, answer }));
export const resolveGate = (id: string, resolution: string) => quiet(conn.rpc("orch.gate_resolve", { id, resolution }));
export const stopWorker = (d: OrchDispatch) => quiet(conn.rpc("orch.worker_stop", { dispatch: d.id }));
export const releaseWorker = (d: OrchDispatch) => quiet(conn.rpc("orch.worker_release", { dispatch: d.id }));
export const keepOpen = (d: OrchDispatch) => quiet(conn.rpc("orch.worker_keep_open", { dispatch: d.id, keep: !d.keep_open }));
export const toggleBlocked = (t: OrchTask) => quiet(conn.rpc("orch.task_update", { id: t.id, status: t.status === "blocked" ? "ready" : "blocked" }));

/** A failed task can be started again from its last dispatch; the coordinator's pane tells the daemon where. */
export async function retryTask(task: OrchTask, run: OrchRun, snap: OrchSnapshot): Promise<void> {
  const prev = last(snap.dispatches.filter((d) => d.task === task.id));
  const r = await quiet(conn.rpc("orch.worker_start", { task: task.id, caller: run.coordinator, retry_of: prev?.id, worktree: "current", repo: prev?.worktree ?? undefined }));
  if (r) toast("Retrying", task.title);
}

export async function readOutput(d: OrchDispatch): Promise<void> {
  const r = await quiet(conn.rpc<{ text: string }>("orch.worker_read", { dispatch: d.id, lines: 80 }));
  if (r) openModal({ title: `Output of ${d.id}`, size: "wide", body: <pre className="mono or-output">{r.text}</pre> });
}

export async function showPreamble(task: OrchTask): Promise<void> {
  const r = await quiet(conn.rpc<{ preamble?: string }>("orch.dispatch_show", { task: task.id, preamble: true }));
  openModal({ title: "What the worker was told", size: "wide", body: <pre className="mono or-output">{r?.preamble ?? "No worker has started for this task yet."}</pre> });
}

export const hasActive = (task: OrchTask, snap: OrchSnapshot): boolean => !!activeDispatch(task, snap.dispatches);

/** Set `orchestration.enabled = true` in settings.toml (the daemon reloads it within 2 s). */
export async function enableOrchestration(): Promise<boolean> {
  try {
    const { files } = await conn.rpc<{ files: { name: string; text: string }[] }>("settings.files", {});
    const text = files.find((f) => f.name === "settings.toml")?.text ?? "";
    await conn.rpc("settings.write", { name: "settings.toml", text: setTomlBool(text, "orchestration", "enabled", true) });
    return true;
  } catch (e) { errorToast(e); return false; }
}

export const startRun = (p: { objective: string; repo: string; agent: string; worker_agent: string; worktree: string }) =>
  quiet(conn.rpc<{ run: string; pane: { id: string } }>("orch.run_start", p));

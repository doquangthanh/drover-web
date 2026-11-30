// What the daemon sends for orchestration (`orch` in the state and in `orch` events; see rust drover-daemon `orchestration/`).
export type TaskStatus = "pending" | "ready" | "dispatched" | "completed" | "failed" | "blocked";
export type RunStatus = "active" | "done" | "cancelled";
export type DispatchStatus = "active" | "succeeded" | "failed" | "stopped" | "abandoned";
export type MsgKind = "status" | "dispatch" | "worker_done" | "escalation" | "question" | "answer" | "heartbeat";

export interface OrchRun {
  id: string; objective: string; status: RunStatus; coordinator: string | null; created_at: number;
  counts: Partial<Record<TaskStatus, number>>; unread: number;
}
export interface OrchTask {
  id: string; run: string; title: string; spec: string; deps: string[]; status: TaskStatus;
  result: { outcome?: string; summary?: string; files?: string[]; reason?: string } | null; attempts: number; created_at: number;
}
export interface OrchDispatch {
  id: string; task: string; run: string; attempt: number; pane: string | null; worktree: string | null; agent: string;
  model?: string | null; effort?: string | null; status: DispatchStatus; keep_open: boolean; released: boolean;
  started_at: number; ended_at: number | null;
}
export interface OrchGate { id: string; run: string; task: string; question: string; options: string[]; resolution: string | null; created_at: number }
export interface OrchMessage {
  id: string; run: string; from: string; to: string; kind: MsgKind; subject: string; body: string; task_id: string | null;
  dispatch_id: string | null; outcome: string | null; files: string[]; options: string[]; resolution: string | null; at: number; handled: boolean;
}
export interface OrchSnapshot {
  runs: OrchRun[]; tasks: OrchTask[]; dispatches: OrchDispatch[]; gates: OrchGate[]; current_run: string | null;
}

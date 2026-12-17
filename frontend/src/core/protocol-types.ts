// Wire shapes of the drover daemon (`combined_state()` + /ws messages). Fields are optional where the daemon may omit them.

export type PaneState = "blocked" | "done" | "working" | "idle" | "exited" | string;

export interface Pane {
  id: string;
  cols?: number;   // terminal size the daemon keeps (pane.read text is cut at this width)
  rows?: number;
  name?: string;
  title?: string;
  command?: string;
  kind?: string;
  state: PaneState;
  unread?: boolean;
  exit_code?: number | null;
  cwd?: string;
  since?: number;
  created_at?: number;
  space_id?: string;
  tab_id?: string;
  machine?: string;
  /** Display text an agent reported with OSC 7501 `summary=`. */
  summary?: string;
}

export type LayoutNode =
  | { pane: string; a?: undefined; b?: undefined }
  | { split?: "row" | "col"; ratio?: number; a: LayoutNode; b: LayoutNode; pane?: undefined };

export interface Tab {
  id: string;
  name?: string;
  space_id: string;
  layout?: LayoutNode | null;
  focused?: string | null;
  zoomed?: boolean;
  machine?: string;
}

export interface Space {
  id: string;
  name?: string;
  color?: number;
  cwd?: string;
  branch?: string;
  dirty?: number;
  ahead?: number;
  machine?: string;
}

export interface StoppedPane { id: string; [k: string]: unknown }

export interface Snapshot {
  spaces?: Space[];
  tabs?: Tab[];
  panes?: Pane[];
  stopped?: StoppedPane[];
}

export interface Machine {
  alias: string;
  status?: string;
  error?: string | null;
  latency_ms?: number | null;
  snapshot?: Snapshot | null;
  [k: string]: unknown;
}

export interface RawState extends Snapshot {
  machines?: Machine[];
  policy_pending?: unknown[];
  /** Latest post-run check result per folder (Rust daemon only; absent on the Python daemon). */
  checks?: Record<string, CheckSummary>;
  notify?: Record<string, unknown>;
  prefix?: string;
  theme?: string;
  file_icons?: string;
  terminal_font?: { family?: string; size?: number };
  [k: string]: unknown;
}

export interface StatusEvent { pane: Pane; new?: string; old?: string }

/** Messages the daemon sends over /ws. */
export type ServerMessage =
  | { t: "res"; id: number; result?: unknown; error?: { message: string; code?: string | number } }
  | { t: "ev"; name: string; data: unknown }
  | { t: "out" | "replay"; pane: string; data: string };

/** Post-run checks of one folder (`check` event, `checks` map of the state). `cwd` is the daemon's normalised folder key. */
export interface CheckSummary {
  cwd: string;
  pane: string | null;
  /** queued | running | passed | failed | cancelled */
  status: string;
  source?: string;
  started_at: number;
  finished_at: number | null;
  total: number;
  passed: number;
  failed: number;
  steps?: { name: string; status: string }[];
}

/** One step of a full run (`check.list` with a folder). */
export interface CheckStepResult { name: string; command: string[]; status: string; exit: number | null; ms: number; output: string }
export interface CheckRun extends CheckSummary { results: CheckStepResult[] }

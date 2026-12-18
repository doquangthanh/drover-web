// The Electron window's Browser tabs (`window.droverDesktop.browser`, drover-desktop electron/src/preload-ui.ts):
// real pages laid over the UI instead of an iframe through the daemon proxy. Absent in a normal browser.

export interface DesktopRect { x: number; y: number; width: number; height: number }

/** Page events; `tab` is the space id the page belongs to. */
export type DesktopPageEvent =
  | { tab: string; drover: "location"; href: string; title?: string; canBack?: boolean; canForward?: boolean }
  | { tab: string; drover: "loading" | "ready" }
  | { tab: string; drover: "pick"; payload: unknown; extras?: unknown }
  | { tab: string; drover: "design"; on: boolean }
  | { tab: string; drover: "error"; message: string };

export interface DesktopBrowser {
  open(tab: string, url: string): Promise<boolean>;
  setBounds(tab: string, rect: DesktopRect): Promise<void>;
  hide(tab: string): Promise<void>;
  close(tab: string): Promise<void>;
  nav(tab: string, action: "back" | "forward" | "reload"): Promise<void>;
  design(tab: string, on: boolean): Promise<void>;
  /** Open a pick screenshot in the system viewer; false when refused or failed. */
  openShot?(file: string): Promise<boolean>;
  onEvent(fn: (e: DesktopPageEvent) => void): () => void;
  /** `dr browser` request on this tab's page (browser-agent-relay.ts): {text, path?} or {error}. */
  agent?(tab: string, action: string, args: unknown): Promise<{ text?: string; path?: string; error?: string } | null>;
}

/** The window's own buttons where the system title bar is hidden (Electron on Linux / Windows). */
export interface DesktopFrame {
  act(action: "minimize" | "maximize" | "close" | "state"): Promise<{ custom: boolean; maximized: boolean } | null>;
  onState(fn: (s: { maximized: boolean }) => void): () => void;
  /** Edge drag: (edge, "start") on pointer down, then (edge, dx, dy) = screen px moved since. */
  resize?(edge: string, dx: number | "start", dy?: number): Promise<void>;
}

declare global {
  interface Window { droverDesktop?: { shell?: string; browser?: DesktopBrowser; frame?: DesktopFrame } }
}

/** The Electron Browser tabs, or null in a normal browser (iframe + proxy there). */
export function desktopBrowser(): DesktopBrowser | null {
  return typeof window !== "undefined" ? window.droverDesktop?.browser ?? null : null;
}

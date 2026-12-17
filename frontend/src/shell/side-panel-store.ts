// The right side panel of the workspace (Claude Code Desktop style): Browser / Changes / Files next to the agent,
// opened and closed from the top bar, resized by its divider. Kept per device.
import { createContext, useContext, useSyncExternalStore } from "react";
import { create } from "zustand";

export type PanelName = "browser" | "changes" | "files";
export const PANELS: [PanelName, string][] = [["files", "Files"], ["changes", "Changes"], ["browser", "Browser"]];
export const isPanel = (v: unknown): v is PanelName => v === "browser" || v === "changes" || v === "files";

const KEY = "drover-side-panel";
interface Saved { panel: PanelName | null; width: number }
export const PANEL_MIN = 320;
export const clampWidth = (w: number, total: number) => Math.round(Math.max(PANEL_MIN, Math.min(w, total * 0.75, total - 320)));

function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { panel: isPanel(v.panel) ? v.panel : null, width: Number.isFinite(v.width) ? Math.max(PANEL_MIN, v.width) : 560 };
  } catch { return { panel: null, width: 560 }; }
}

export const useSidePanel = create<Saved>(() => load());
function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(useSidePanel.getState())); } catch { /* private mode */ }
}

/** Open `name`, or close it when it is already open. */
export function togglePanel(name: PanelName): void {
  useSidePanel.setState((s) => ({ panel: s.panel === name ? null : name }));
  save();
}
export function openPanel(name: PanelName): void { useSidePanel.setState({ panel: name }); save(); }
export function closePanel(): void { useSidePanel.setState({ panel: null }); save(); }
export function setPanelWidth(width: number): void { useSidePanel.setState({ width }); save(); }

/** True inside the side panel: views drop what the centre already shows (the docked agent). */
export const InSidePanel = createContext(false);
export const useInSidePanel = (): boolean => useContext(InSidePanel);

/** The side panel is for wide screens; phones and narrow windows keep full-page views. */
export const panelFits = (): boolean => typeof window !== "undefined" && window.innerWidth >= 1100;
const onResize = (fn: () => void) => { window.addEventListener("resize", fn); return () => window.removeEventListener("resize", fn); };
export const useWideWindow = (): boolean => useSyncExternalStore(onResize, panelFits);

/** Top bar buttons: the side panel on a wide window, the full-page view otherwise. */
export function openBeside(name: PanelName, showFullPage: (v: string) => void): void {
  if (panelFits()) togglePanel(name); else showFullPage(name);
}

// Browser view state per space, kept while the user switches views: the page, its proxy and the Design Mode pick.
import { create } from "zustand";
import type { Proxy } from "./browser-logic";
import { INCLUDE_ALL, type PickExtras, type PickInclude, type PickPayload } from "./design-pick-logic";

export interface BrowserUi {
  address: string;           // what the address box shows / the user typed
  proxy: Proxy | null;       // the daemon proxy of the page shown (browser, phone)
  page: string | null;       // desktop window: the real page's URL (no proxy)
  followed: boolean;         // opened from a terminal's dev server: may follow it (new port, restart)
  followPane: string | null; // the terminal whose server the page follows
  canBack: boolean;          // desktop window: the page's history
  canForward: boolean;
  path: string;              // dev-server path of the page (follows in-page navigation)
  loadKey: number;           // bumps to reload the frame
  design: boolean;           // Design Mode on: the next click in the page picks an element
  ready: boolean;            // the page's picker answered (Design Mode and back/forward need it)
  pick: PickPayload | null;  // picked element waiting to be sent
  extras: PickExtras | null; // desktop window: screenshot, console errors, failed requests of that pick
  include: PickInclude;      // which extras go with it
  note: string;              // what the user wants changed, sent with the pick
  error: string | null;
}

export const DEFAULT_BROWSER: BrowserUi = {
  address: "", proxy: null, page: null, followed: false, followPane: null, canBack: false, canForward: false, path: "/", loadKey: 0, design: false, ready: false,
  pick: null, extras: null, include: INCLUDE_ALL, note: "", error: null,
};

// `bySpace` is keyed by a browser key: the space id, or `worktreeBrowserKey(space, worktree)` for a worktree's own page.
export const useBrowserUi = create<{ bySpace: Record<string, BrowserUi> }>(() => ({ bySpace: {} }));

/** The worktree whose page the Browser view shows, per space (null = the space's own page). */
export const useBrowserWorktree = create<{ bySpace: Record<string, string | null> }>(() => ({ bySpace: {} }));
export const setBrowserWorktree = (spaceId: string, path: string | null): void =>
  useBrowserWorktree.setState((s) => ({ bySpace: { ...s.bySpace, [spaceId]: path } }));

export const getBrowserUi = (spaceId: string): BrowserUi => useBrowserUi.getState().bySpace[spaceId] ?? DEFAULT_BROWSER;

export function patchBrowserUi(spaceId: string, patch: Partial<BrowserUi>): void {
  useBrowserUi.setState((s) => ({ bySpace: { ...s.bySpace, [spaceId]: { ...(s.bySpace[spaceId] ?? DEFAULT_BROWSER), ...patch } } }));
}

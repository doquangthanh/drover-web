// A browser tab of a tab group. In the Electron window: the real page (a Chromium view laid over the group, same
// machinery as the Browser view, keyed by the tab's item id), with back / forward / reload. In a browser or phone:
// a card with the address, "Open in browser", and "Design Mode" for a dev server (the Browser view can pick there).
import { useEffect } from "react";
import { openAddress } from "../browser/browser-actions";
import { displayPageUrl, parseAddress } from "../browser/browser-logic";
import { DEFAULT_BROWSER, useBrowserUi } from "../browser/browser-store";
import { desktopBrowser } from "../browser/desktop-bridge";
import { DesktopPageFrame } from "../browser/desktop-page-frame";
import { ensureDesktopEvents } from "../browser/desktop-page-events";
import { useStore } from "../core/store";
import type { DocItem, SpaceLayout } from "./group-tree";

const opened = new Map<string, string>(); // item id -> space, pages open in the Electron window

/** Close the Electron pages of browser tabs that left the space's layout (closed, or the space went away). */
export function syncDesktopBrowserTabs(space: string, layout: SpaceLayout): void {
  const desktop = desktopBrowser();
  if (!desktop) return;
  for (const [id, sp] of [...opened]) {
    if (sp === space && layout.items?.[id]?.kind !== "browser") { opened.delete(id); void desktop.close(id); }
  }
}

/** Show the address in the Browser view, where Design Mode can pick elements. */
function designMode(space: string, url: string): void {
  useStore.getState().setUi({ view: "browser", spaceId: space, mobilePane: null });
  void openAddress(space, url);
}

function DesktopBrowserTab({ space, id, url }: { space: string; id: string; url: string }) {
  const desktop = desktopBrowser()!;
  const ui = useBrowserUi((s) => s.bySpace[id]) ?? DEFAULT_BROWSER;
  const shown = useStore((s) => s.ui.view === "workspace");
  useEffect(() => {
    ensureDesktopEvents();
    if (opened.get(id) === space) return; // already loaded: keep its page and history
    opened.set(id, space);
    void desktop.open(id, url);
  }, [desktop, id, space, url]);
  const here = ui.page ?? url;
  return (
    <div className="tg-doc">
      <div className="tg-doc-head">
        <button className="ibtn" aria-label="Back" disabled={!ui.canBack} onClick={() => void desktop.nav(id, "back")}>‹</button>
        <button className="ibtn" aria-label="Forward" disabled={!ui.canForward} onClick={() => void desktop.nav(id, "forward")}>›</button>
        <button className="ibtn" aria-label="Reload" onClick={() => void desktop.nav(id, "reload")}>↻</button>
        <span className="mono grow trunc" title={here}>{displayPageUrl(here)}</span>
        <button className="btn sm" title="Open this page in the Browser view to pick elements for an agent" onClick={() => designMode(space, here)}>Design Mode</button>
        <a className="btn sm" href={here} target="_blank" rel="noopener noreferrer">Open in browser</a>
      </div>
      {ui.error ? <div className="errtext" style={{ padding: "6px 12px" }}>{ui.error}</div> : null}
      <div className="tg-page"><DesktopPageFrame tab={id} design={false} visible={shown} /></div>
    </div>
  );
}

function BrowserCard({ space, url, title }: { space: string; url: string; title: string }) {
  return (
    <div className="tg-note tg-col">
      <div>{title}</div>
      <div className="mono meta">{url}</div>
      <div className="row" style={{ gap: 8, marginTop: 6 }}>
        <a className="btn sm pri" href={url} target="_blank" rel="noopener noreferrer">Open in browser</a>
        {parseAddress(url) ? <button className="btn sm" onClick={() => designMode(space, url)}>Design Mode</button> : null}
      </div>
      <div className="meta">Pages show inside the group in the Drover desktop window.</div>
    </div>
  );
}

export function BrowserTabView({ space, id, item }: { space: string; id: string; item: DocItem }) {
  const url = typeof item.props?.url === "string" && /^https?:\/\//i.test(item.props.url) ? item.props.url : "";
  if (!url) return <div className="tg-note">This browser tab has no http(s) address.</div>;
  return desktopBrowser() ? <DesktopBrowserTab space={space} id={id} url={url} /> : <BrowserCard space={space} url={url} title={item.title || url} />;
}

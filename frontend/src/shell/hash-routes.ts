// Location-hash links into the UI, at start and whenever the hash changes (the desktop window sets it when a
// second `drover` launch or a tray item asks for a view):
//   #browser?space=..&url=..   #files?space=..&file=..&line=..   #pane?id=%253   #inbox, #changes, ...
import { allActions } from "../actions/build-actions";
import { openBrowserFromHash } from "../browser/browser-hash";
import { parseBrowserHash } from "../browser/browser-logic";
import { useStore } from "../core/store";
import { parseFileHash } from "../files/file-hash";
import { openFileFromHash } from "../files/open-from-hash";
import { parsePaneHash } from "./hash-routes-logic";

const OPENABLE = ["inbox", "changes", "files", "machines", "settings", "server", "browser"];

/** Focus the pane once it has arrived from the daemon (a cold start has no panes yet). */
function focusPaneWhenKnown(id: string, timeoutMs = 15000): void {
  const tryFocus = (): boolean => {
    if (!useStore.getState().paneById.get(id)) return false;
    allActions.focusPane(id, true);
    return true;
  };
  if (tryFocus()) return;
  const stop = useStore.subscribe(() => { if (tryFocus()) stop(); });
  setTimeout(stop, timeoutMs);
}

function routeHash(hash: string): void {
  const browserLink = parseBrowserHash(hash);
  const fileLink = parseFileHash(hash);
  const paneId = parsePaneHash(hash);
  const view = hash.replace(/^#/, "");
  if (!browserLink && !fileLink && !paneId && !OPENABLE.includes(view)) return;
  history.replaceState(null, "", location.pathname);
  if (browserLink) openBrowserFromHash(browserLink);
  else if (fileLink) openFileFromHash(fileLink);
  else if (paneId) focusPaneWhenKnown(paneId);
  else queueMicrotask(() => allActions.show(view));
}

export function installHashRoutes(): void {
  routeHash(location.hash);
  window.addEventListener("hashchange", () => routeHash(location.hash));
}

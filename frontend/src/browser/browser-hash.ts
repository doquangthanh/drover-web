// `#browser?space=<id>&url=localhost:5173`: how the native window (and links) open the Browser view on a dev server.
import { allActions } from "../actions/build-actions";
import { useStore } from "../core/store";
import { openAddress } from "./browser-actions";
import type { BrowserHash } from "./browser-logic";

/** Switch to the space once it has arrived from the daemon, show the Browser view, open the page. */
export function openBrowserFromHash(target: BrowserHash, timeoutMs = 15000): void {
  const tryOpen = (): boolean => {
    if (!useStore.getState().spaceById.get(target.space)) return false;
    useStore.getState().setUi({ spaceId: target.space });
    allActions.show("browser");
    if (target.url) void openAddress(target.space, target.url);
    return true;
  };
  if (tryOpen()) return;
  const stop = useStore.subscribe(() => { if (tryOpen()) stop(); });
  setTimeout(stop, timeoutMs);
}

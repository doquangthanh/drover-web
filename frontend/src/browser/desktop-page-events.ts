// Page events of the desktop window's Browser tabs -> the Browser state of their space. Installed once, so a page
// keeps reporting while the user is on another view.
import { displayPageUrl } from "./browser-logic";
import { patchBrowserUi } from "./browser-store";
import { readExtras, readPick } from "./design-pick-logic";
import { desktopBrowser, type DesktopPageEvent } from "./desktop-bridge";

let installed = false;

export function onDesktopPageEvent(e: DesktopPageEvent): void {
  const space = e.tab;
  if (typeof space !== "string") return;
  switch (e.drover) {
    case "location":
      if (typeof e.href !== "string") break;
      patchBrowserUi(space, /^https?:\/\//i.test(e.href) // an error page (chrome-error://) keeps the address typed
        ? { page: e.href, address: displayPageUrl(e.href), canBack: e.canBack === true, canForward: e.canForward === true }
        : { canBack: e.canBack === true, canForward: e.canForward === true });
      break;
    case "loading": patchBrowserUi(space, { ready: false, error: null }); break;
    case "ready": patchBrowserUi(space, { ready: true }); break;
    case "pick": {
      const pick = readPick(e.payload);
      if (pick) patchBrowserUi(space, { pick, extras: readExtras(e.extras), design: false });
      break;
    }
    case "design": patchBrowserUi(space, { design: e.on === true }); break;
    case "error": patchBrowserUi(space, { ready: false, error: String(e.message ?? "The page failed to load.") }); break;
  }
}

export function ensureDesktopEvents(): void {
  const desktop = desktopBrowser();
  if (installed || !desktop) return;
  installed = true;
  desktop.onEvent(onDesktopPageEvent);
}

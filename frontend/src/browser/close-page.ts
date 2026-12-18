import { conn } from "../core/connection";
import { getBrowserUi, patchBrowserUi } from "./browser-store";
import { desktopBrowser } from "./desktop-bridge";

/** Leave the page and stop its proxy. */
export function closePage(spaceId: string): void {
  const { proxy, page } = getBrowserUi(spaceId);
  if (proxy) conn.rpc("browser.close", { id: proxy.id }).catch(() => {});
  if (page) void desktopBrowser()?.close(spaceId);
  patchBrowserUi(spaceId, { proxy: null, page: null, followed: false, ready: false, design: false, pick: null, note: "", error: null });
}

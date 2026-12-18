// The desktop window's page area: an empty box; the real page (an Electron view drawn above the UI) follows its
// place on screen. The page is hidden while a dialog, the palette or a context menu is open (it would cover them)
// and when the Browser view is left.
import { useEffect, useRef } from "react";
import { useContextMenu } from "../core/context-menu-store";
import { useModal } from "../overlays/modal-store";
import { desktopBrowser } from "./desktop-bridge";

/** `visible`: false while the page's container is hidden (a tab group's page while another view is shown). */
export function DesktopPageFrame({ tab, design, visible = true }: { tab: string; design: boolean; visible?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const modal = useModal((s) => !!s.current);
  const menu = useContextMenu((s) => !!s.menu);
  const covered = modal || menu || !visible;

  useEffect(() => {
    const desktop = desktopBrowser(), el = box.current;
    if (!desktop || !el) return;
    if (covered) { void desktop.hide(tab); return; }
    let last = "";
    const sync = () => {
      const r = el.getBoundingClientRect();
      const key = `${r.x},${r.y},${r.width},${r.height}`;
      if (key === last) return;
      last = key;
      void desktop.setBounds(tab, { x: r.x, y: r.y, width: r.width, height: r.height });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    window.addEventListener("resize", sync);
    const poll = window.setInterval(sync, 400); // moves without a resize (sidebar, split ratio)
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", sync);
      window.clearInterval(poll);
      void desktop.hide(tab);
    };
  }, [tab, covered]);

  return <div ref={box} className={"bw-frame" + (design ? " design" : "")} aria-label="Page" />;
}

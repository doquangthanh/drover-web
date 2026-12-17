// Minimize, maximize / restore and close at the right end of the top bar, where the Electron window has no system
// title bar (Linux, Windows), as the native window had. Nothing in a normal browser or on macOS.
import { useEffect, useState } from "react";
import { Icon } from "../ui/atoms/icon";

const frame = () => (typeof window !== "undefined" ? window.droverDesktop?.frame ?? null : null);

/** Whether the window draws its own title bar buttons (known after the first answer from Electron). */
export function useCustomFrame(): { custom: boolean; maximized: boolean } {
  const [s, setS] = useState({ custom: false, maximized: false });
  useEffect(() => {
    const f = frame();
    if (!f) return;
    let live = true;
    void f.act("state").then((r) => { if (live && r) setS(r); });
    const off = f.onState(({ maximized }) => setS((o) => ({ ...o, maximized })));
    return () => { live = false; off(); };
  }, []);
  useEffect(() => { document.documentElement.classList.toggle("custom-frame", s.custom); }, [s.custom]);
  return s;
}

const EDGES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;

/** Invisible strips on the window's edges and corners: dragging one resizes the window (Linux gets no resize border
 * once the system frame is gone), as the native window's window_controls.rs. Mounted once, in the app shell. */
export function WindowResizeEdges() {
  const { custom, maximized } = useCustomFrame();
  const f = frame();
  if (!custom || maximized || !f?.resize) return null;
  const down = (edge: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget, x0 = e.screenX, y0 = e.screenY;
    el.setPointerCapture(e.pointerId);
    void f.resize!(edge, "start");
    let queued = false, last = { dx: 0, dy: 0 };
    const move = (m: PointerEvent) => {
      last = { dx: m.screenX - x0, dy: m.screenY - y0 };
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; void f.resize!(edge, last.dx, last.dy); });
    };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  return <>{EDGES.map((edge) => <div key={edge} className={`wedge wedge-${edge}`} onPointerDown={down(edge)} />)}</>;
}

export function WindowControls() {
  const { custom, maximized } = useCustomFrame();
  if (!custom) return null;
  const act = (a: "minimize" | "maximize" | "close") => () => void frame()?.act(a);
  return (
    <div className="wctl desk">
      <button aria-label="Minimize" onClick={act("minimize")}><span className="wg-min" /></button>
      <button aria-label={maximized ? "Restore" : "Maximize"} onClick={act("maximize")}>
        <span className={maximized ? "wg-restore" : "wg-max"} />
      </button>
      <button className="close" aria-label="Close" onClick={act("close")}><Icon name="close" /></button>
    </div>
  );
}

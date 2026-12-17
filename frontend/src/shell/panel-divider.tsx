import { useLayoutEffect, useRef, useState } from "react";
import { clampWidth, setPanelWidth } from "./side-panel-store";

const SIDEBAR_KEY = "drover-sidebar-width";
const widthVar = "--custom-sidebar-width";

export function PanelDivider({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; width: number } | null>(null);
  const [width, setWidth] = useState(0);
  const box = () => (left ? handle.current?.parentElement : handle.current?.nextElementSibling) as HTMLElement | null;

  useLayoutEffect(() => {
    const el = box();
    if (!el) return;
    if (left) {
      try {
        const saved = Number(localStorage.getItem(SIDEBAR_KEY));
        if (saved >= 220 && saved <= 520) el.style.setProperty(widthVar, saved + "px");
      } catch { /* storage disabled */ }
    }
    const observer = new ResizeObserver(() => setWidth(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [left]);

  function resize(value: number | null, save: boolean) {
    const el = box();
    if (!el) return;
    if (left) {
      const w = value === null ? null : Math.round(Math.max(220, Math.min(520, window.innerWidth * .4, value)));
      if (w === null) el.style.removeProperty(widthVar);
      else el.style.setProperty(widthVar, w + "px");
      if (save) {
        try {
          if (w === null) localStorage.removeItem(SIDEBAR_KEY);
          else localStorage.setItem(SIDEBAR_KEY, String(w));
        } catch { /* storage disabled */ }
      }
    } else {
      const w = value === null ? 560 : clampWidth(value, el.parentElement!.clientWidth);
      el.style.width = w + "px";
      if (save) setPanelWidth(w);
    }
  }

  return <div ref={handle} className={"sp-divider" + (left ? " sidebar-divider" : "")}
    role="separator" tabIndex={0} aria-label={left ? "Resize sidebar" : "Resize the side panel"}
    aria-orientation="vertical" aria-valuenow={width} aria-valuetext={width + " pixels"}
    aria-valuemin={left ? 220 : 320} aria-valuemax={left ? 520 : window.innerWidth}
    title="Drag or use ← → to resize · Double-click to reset"
    onDoubleClick={() => resize(null, true)}
    onKeyDown={e => {
      if (e.key === "Home" || e.key === "Enter") resize(null, true);
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const delta = (e.shiftKey ? 48 : 16) * (e.key === "ArrowLeft" ? -1 : 1);
        resize((box()?.offsetWidth ?? width) + (left ? delta : -delta), true);
      } else return;
      e.preventDefault();
    }}
    onPointerDown={e => {
      if (e.button !== 0 || !e.isPrimary) return;
      drag.current = { start: e.clientX, width: box()!.offsetWidth };
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e => {
      const d = drag.current;
      if (d && e.currentTarget.hasPointerCapture(e.pointerId)) resize(d.width + (e.clientX - d.start) * (left ? 1 : -1), false);
    }}
    onLostPointerCapture={() => {
      if (drag.current && box()?.offsetWidth !== drag.current.width) resize(box()!.offsetWidth, true);
      drag.current = null;
    }}
  />;
}

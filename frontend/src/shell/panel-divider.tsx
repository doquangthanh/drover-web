import { useLayoutEffect, useRef, useState } from "react";
import { clampWidth, setPanelWidth } from "./side-panel-store";

const SIDEBAR_KEY = "drover-sidebar-width";


export function PanelDivider({ side }: { side: "left" | "right" | "files" }) {
  const files = side === "files";
  const left = side !== "right";
  const widthVar = files ? "--files-tree-width" : "--custom-sidebar-width";
  const storageKey = files ? "drover-files-tree-width" : SIDEBAR_KEY;
  const min = files ? 140 : 220;
  const max = files ? 640 : 520;
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; width: number } | null>(null);
  const [width, setWidth] = useState(0);
  const box = () => (files ? handle.current?.previousElementSibling : left ? handle.current?.parentElement : handle.current?.nextElementSibling) as HTMLElement | null;

  useLayoutEffect(() => {
    const el = box();
    if (!el) return;
    if (left) {
      try {
        const saved = Number(localStorage.getItem(storageKey));
        if (saved >= min && saved <= max) el.style.setProperty(widthVar, saved + "px");
      } catch { /* storage disabled */ }
    }
    const observer = new ResizeObserver(() => setWidth(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [side]);

  function resize(value: number | null, save: boolean) {
    const el = box();
    if (!el) return;
    if (left) {
      const limit = files ? (el.parentElement?.clientWidth ?? 0) * .45 : window.innerWidth * .4;
      const w = value === null ? null : Math.round(Math.max(min, Math.min(max, limit, value)));
      if (w === null) el.style.removeProperty(widthVar);
      else el.style.setProperty(widthVar, w + "px");
      if (save) {
        try {
          if (w === null) localStorage.removeItem(storageKey);
          else localStorage.setItem(storageKey, String(w));
        } catch { /* storage disabled */ }
      }
    } else {
      const w = value === null ? 560 : clampWidth(value, el.parentElement!.clientWidth);
      el.style.width = w + "px";
      if (save) setPanelWidth(w);
    }
  }

  return <div ref={handle} className={"sp-divider" + (files ? " files-divider" : left ? " sidebar-divider" : "")}
    role="separator" tabIndex={0} aria-label={files ? "Resize file tree" : left ? "Resize sidebar" : "Resize the side panel"}
    aria-orientation="vertical" aria-valuenow={width} aria-valuetext={width + " pixels"}
    aria-valuemin={left ? min : 320} aria-valuemax={left ? max : window.innerWidth}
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

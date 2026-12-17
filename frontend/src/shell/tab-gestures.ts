import { useState, type HTMLAttributes } from "react";
import { moveTab } from "../workspace/tab-order";

const TYPE = "application/x-drover-tab";

// Both terminal and content tabs share one strip. Dropping onto a tab takes its index.
export function useTabGestures(space: string | null, ids: string[]) {
  const [drag, setDrag] = useState<{ id: string; target: string } | null>(null);
  return (id: string, index: number): HTMLAttributes<HTMLDivElement> => {
    const source = drag ? ids.indexOf(drag.id) : -1;
    return {
      draggable: true,
      "aria-posinset": index + 1,
      "aria-setsize": ids.length,
      style: drag?.id === id ? { opacity: .45 } : drag?.target === id
        ? { boxShadow: `inset ${source < index ? -3 : 3}px 0 var(--accent)` } : undefined,
      onDragStart(e) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(TYPE, id);
        setDrag({ id, target: id });
      },
      onDragOver(e) {
        if (!drag || !e.dataTransfer.types.includes(TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (drag.target !== id) setDrag({ ...drag, target: id });
        const bar = e.currentTarget.parentElement;
        if (!bar) return;
        const rect = bar.getBoundingClientRect();
        if (e.clientX < rect.left + 24) bar.scrollLeft -= 24;
        else if (e.clientX > rect.right - 24) bar.scrollLeft += 24;
      },
      onDrop(e) {
        if (!space || !drag || e.dataTransfer.getData(TYPE) !== drag.id) return;
        e.preventDefault();
        moveTab(space, ids, drag.id, index);
        setDrag(null);
      },
      onDragEnd: () => setDrag(null),
    };
  };
}

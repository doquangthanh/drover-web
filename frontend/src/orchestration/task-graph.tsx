// The tasks as a graph: a box per task, an arrow from each dependency to the task that waits for it.
import type { Pane } from "../core/protocol-types";
import { graphLayout, NODE_H, NODE_W, taskChip } from "./orch-logic";
import type { OrchSnapshot, OrchTask } from "./orch-types";
import { TONE_COLOR } from "./state-chip";

export function TaskGraph({ tasks, snap, panes, selected, onSelect }: { tasks: OrchTask[]; snap: OrchSnapshot; panes: Pane[]; selected: string | null; onSelect: (id: string) => void }) {
  if (!tasks.length) return null;
  const g = graphLayout(tasks);
  return (
    <div className="or-card or-scroll">
      <div className="or-card-head">Task graph <span className="meta">arrows point to the task that waits</span></div>
      <svg viewBox={`0 0 ${g.width} ${g.height}`} width={g.width} height={g.height} role="group" aria-label="Task graph">
        <defs><marker id="or-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="var(--dim)" /></marker></defs>
        {g.edges.map((e) => <path key={e.from + e.to} d={e.d} fill="none" stroke="var(--dim)" strokeWidth="1.3" markerEnd="url(#or-arrow)" />)}
        {g.nodes.map(({ task, x, y }) => {
          const chip = taskChip(task, snap, panes), color = TONE_COLOR[chip.tone];
          return (
            <g key={task.id} role="button" tabIndex={0} aria-label={`${task.title}: ${chip.label}`} className="or-node" onClick={() => onSelect(task.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(task.id); }}>
              <rect x={x} y={y} width={NODE_W} height={NODE_H} rx="8" fill="var(--card)" stroke={color} strokeWidth={task.id === selected ? 2.4 : 1.2} strokeDasharray={chip.tone === "pending" ? "4 3" : undefined} />
              <text x={x + 10} y={y + 19} fill="currentColor" fontSize="12">{task.title.length > 16 ? task.title.slice(0, 15) + "…" : task.title}</text>
              <text x={x + 10} y={y + 35} fill={color} fontSize="11">{chip.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

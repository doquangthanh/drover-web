// "/" in an empty tab group: pick an agent of the space (its tab moves here), a new terminal, or a file (opened here
// as a file tab). Files come from the daemon's `files.find` (ranked), asked again as the text changes.
import { useEffect, useMemo, useRef, useState } from "react";
import { getActions } from "../core/keys";
import { conn } from "../core/connection";
import { useStore } from "../core/store";
import { browserOpenParams } from "./browser-tab-logic";
import { openParams } from "./doc-tabs-logic";
import { closeEmptyGroup, layoutRpc, newTerminalIn } from "./group-actions";
import { quickAgents, quickRows, type QuickRow } from "./group-nav-logic";

export function QuickOpenPanel({ space, group, focused, canClose }: { space: string; group: string; focused: boolean; canClose: boolean }) {
  const [query, setQuery] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const panes = useStore((s) => s.panes);
  const agents = useMemo(() => quickAgents(panes, space, []), [panes, space]);
  const rows = useMemo(() => quickRows(agents, files, query), [agents, files, query]);

  useEffect(() => { if (focused) input.current?.focus(); }, [focused]);
  useEffect(() => {
    let dead = false;
    const t = setTimeout(() => {
      conn.rpc<{ files?: unknown[] }>("files.find", { space, query: query.trim(), limit: 30 })
        .then((r) => { if (!dead) setFiles((r?.files ?? []).filter((f): f is string => typeof f === "string")); })
        .catch(() => { if (!dead) setFiles([]); });
    }, 120);
    return () => { dead = true; clearTimeout(t); };
  }, [space, query]);
  useEffect(() => { setSel(0); }, [query]);

  const run = (row: QuickRow | undefined) => {
    if (!row) return;
    const it = row.item;
    if (it.type === "agent") {
      void layoutRpc("layout.move", space, { item: it.tab, group });
      getActions().selectTab?.(it.tab);
    } else if (it.type === "terminal") void newTerminalIn(space, group);
    else if (it.type === "url") void layoutRpc("layout.open", space, { ...browserOpenParams(space, it.url), group });
    else void layoutRpc("layout.open", space, { ...openParams(space, "file", it.path), group });
  };

  return (
    <div className="tg-quick">
      <div className="row">
        <input ref={input} data-quick={group} className="in grow" value={query} placeholder="Open an agent, a terminal, a file or a URL here…"
          aria-label="Quick open in this group" spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSel((i) => Math.min(rows.length - 1, i + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setSel((i) => Math.max(0, i - 1)); }
            else if (e.key === "Enter") { e.preventDefault(); run(rows[sel]); }
            else if (e.key === "Escape") { e.preventDefault(); setQuery(""); e.currentTarget.blur(); }
          }} />
        {canClose ? <button className="btn sm" title="Close this empty group" onClick={() => closeEmptyGroup(space, group)}>Close group</button> : null}
      </div>
      <div className="tg-quick-list" role="listbox">
        {rows.map((r, i) => (
          <button key={`${r.item.type}:${r.label}:${r.detail}`} role="option" aria-selected={i === sel}
            className={"tg-quick-row" + (i === sel ? " on" : "")} onMouseEnter={() => setSel(i)} onClick={() => run(r)}>
            <span className="trunc">{r.label}</span><span className="meta trunc">{r.detail}</span>
          </button>
        ))}
        {rows.length ? null : <div className="meta" style={{ padding: 8 }}>Nothing matches.</div>}
      </div>
    </div>
  );
}

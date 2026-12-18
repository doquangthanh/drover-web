// One tool call on the timeline, VS Code Claude style: "Name summary" with a coloured dot, and under it a small box with
// the change or the first output lines. Click the name to see the whole input and output.
import { useState } from "react";
import { diffCounts, editDiff, previewLines, toolSummary, type DiffLine } from "./chat-logic";
import type { ToolItem } from "./chat-types";

export function DiffView({ lines, max = 400 }: { lines: DiffLine[]; max?: number }) {
  return (
    <div className="diff-box">
      {lines.slice(0, max).map((l, i) => <div key={i} className={`dl ${l.sign === "+" ? "add" : l.sign === "-" ? "del" : ""}`}>{l.sign} {l.text}</div>)}
      {lines.length > max ? <div className="dl more">… +{lines.length - max} lines</div> : null}
    </div>
  );
}

function Output({ item, open }: { item: ToolItem; open: boolean }) {
  const diff = editDiff(item.name, item.input);
  if (diff) {
    const c = diffCounts(diff);
    return <>
      <div className="tc-sub">Updated with <b>{c.added}</b> addition{c.added === 1 ? "" : "s"} and <b>{c.removed}</b> removal{c.removed === 1 ? "" : "s"}</div>
      <DiffView lines={diff} max={open ? 400 : 12} />
    </>;
  }
  if (item.status === "running") return <div className="tc-sub dim">Running…</div>;
  if (!item.result) return <div className="tc-sub dim">{item.status === "stopped" ? "Interrupted" : "(no output)"}</div>;
  if (open) return <pre className={"tc-out" + (item.is_error ? " bad" : "")}>{item.result.normalize("NFC")}</pre>;
  const { head, more } = previewLines(item.result.normalize("NFC"));
  return <pre className={"tc-out" + (item.is_error ? " bad" : "")}>{head.join("\n")}{more ? <span className="dim">{`\n… +${more} lines (click to expand)`}</span> : null}</pre>;
}

export function ToolCard({ item }: { item: ToolItem }) {
  const [open, setOpen] = useState(false);
  const summary = toolSummary(item.name, item.input);
  const extra = open ? Object.entries(item.input).filter(([k]) => !["old_string", "new_string", "content", "edits"].includes(k)) : [];
  return (
    <div className={`tl tl-tool ${item.status}` + (item.parent ? " sub" : "")} aria-label={`${item.name} ${item.status}`}>
      <button className="tl-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{item.name}</b>{summary ? <span className="tc-sum">{summary}</span> : null}<span className="tl-caret">{open ? "▾" : "▸"}</span>
      </button>
      <div className="tc-box">
        <Output item={item} open={open} />
        {extra.length ? (
          <div className="tc-input">{extra.map(([k, v]) => <div key={k}><span className="dim">{k}:</span> {typeof v === "string" ? v : JSON.stringify(v)}</div>)}</div>
        ) : null}
      </div>
    </div>
  );
}

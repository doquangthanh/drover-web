// What a diff / file tab of a tab group shows: read-only, fetched with the existing RPCs (`worktree.diff`,
// `files.read`), read again when its props or the space's changed-file count change, or on Refresh. Editing stays
// in the Files view ("Open in Files").
import { useEffect, useState } from "react";
import { DiffView } from "../changes/diff-view";
import { conn } from "../core/connection";
import { useStore } from "../core/store";
import { openFileAt } from "../files/open-from-terminal";
import { BrowserTabView } from "./browser-tab-view";
import { fetchPlan, fileBody, type DocBody } from "./doc-tabs-logic";
import type { DocItem } from "./group-tree";

function useDocBody(space: string, item: DocItem, refresh: number): DocBody | null {
  const cwd = useStore((s) => s.spaceById.get(space)?.cwd ?? "");
  const dirty = useStore((s) => s.spaceById.get(space)?.dirty ?? 0);
  const plan = fetchPlan(item.kind, item.props, space, cwd);
  const key = JSON.stringify([plan, dirty, refresh]);
  const [res, setRes] = useState<{ key: string; body: DocBody } | null>(null);
  useEffect(() => {
    if (!plan) return;
    let dead = false;
    conn.rpc<Record<string, unknown>>(plan.method, plan.params)
      .then((r) => plan.method === "files.read" ? fileBody(r) : { type: "diff" as const, text: String(r?.diff ?? "") })
      .catch((e: unknown): DocBody => ({ type: "error", text: e instanceof Error ? e.message : String(e) }))
      .then((body) => { if (!dead) setRes({ key, body }); });
    return () => { dead = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!plan) return { type: "error", text: "This tab has no valid path inside the space." };
  return res?.body ?? null; // the old content stays while a refresh is read
}

function Body({ body }: { body: DocBody | null }) {
  if (!body) return <div className="tg-note">Loading…</div>;
  if (body.type === "error") return <div className="errtext" style={{ padding: 14 }}>{body.text}</div>;
  if (body.type === "note") return <div className="tg-note">{body.text}</div>;
  if (body.type === "diff") return <DiffView text={body.text} />;
  return (
    <div className="tg-text mono">
      {body.lines.map((l, i) => <div key={i}><span className="ln">{i + 1}</span>{l}</div>)}
    </div>
  );
}

export function DocTabView({ space, id, item }: { space: string; id: string; item: DocItem }) {
  const [refresh, setRefresh] = useState(0);
  const body = useDocBody(space, item, refresh);
  const path = typeof item.props?.path === "string" ? item.props.path : "";
  const spaceObj = useStore((s) => s.spaceById.get(space));
  if (item.kind === "browser") return <BrowserTabView space={space} id={id} item={item} />;
  if (item.kind !== "diff" && item.kind !== "file") {
    return (
      <div className="tg-note tg-col">
        <div>Not supported in this version.</div>
        <div className="meta">{`"${item.title ?? ""}" (${item.kind})`}</div>
      </div>
    );
  }
  return (
    <div className="tg-doc">
      <div className="tg-doc-head">
        <span className="mono grow trunc" title={path}>{path}</span>
        {item.kind === "diff" ? <span className="meta">{`vs ${String(item.props?.base || "HEAD")}`}</span> : null}
        {item.kind === "file" && spaceObj ? <button className="btn sm" onClick={() => openFileAt(spaceObj, path)}>Open in Files</button> : null}
        <button className="btn sm" onClick={() => setRefresh((n) => n + 1)}>Refresh</button>
      </div>
      <div className="tg-doc-body"><Body body={body} /></div>
    </div>
  );
}

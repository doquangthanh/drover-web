// Only show worktrees when the space itself is a repository root.
import { useCallback, useEffect, useState } from "react";
import { allActions } from "../actions/build-actions";
import { conn } from "../core/connection";
import type { Pane, Space } from "../core/protocol-types";
import { machineAlias } from "../core/store-derive";
import { useStore } from "../core/store";
import { patchChangesUi } from "../changes/changes-store";
import type { GitInfo, Worktree } from "../changes/use-changes-data";
import { baseName } from "../overlays/folder-picker-logic";
import { checkBadge, checkForFolder } from "../core/checks-logic";
import type { Chat } from "../chat/chat-types";
import { ChatRowList, sameDir } from "../chat/chat-sidebar";
import { SidebarAgentRow } from "./sidebar-agent-row";
import { paneIndicator } from "./pane-indicator";
import { agentsIndicatorKind } from "./shell-logic";
import { agentsByWorktree } from "./worktree-tree-logic";
import { createWorktree, openWorktreeBrowser, pruneWorktrees, removeWorktree, type RepoRef } from "./worktree-tree-actions";
import { hooks } from "../actions/feature-hooks";
import { useBrowserUi } from "../browser/browser-store";
import { worktreeBrowserKey } from "../browser/worktree-browser-logic";
import { openContextMenu } from "../core/context-menu-store";

function useSpaceRepo(space: Space) {
  const [repo, setRepo] = useState<RepoRef | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const machine = machineAlias(space);
  const cwd = space.cwd || "";
  // branch/dirty change when the user commits or switches, which is when worktree counts move too.
  useEffect(() => {
    let dead = false;
    const rpc = <T,>(m: string, p: Record<string, unknown>) => conn.rpc<T>(m, machine ? { ...p, machine } : p);
    (async () => {
      try {
        const info = await rpc<GitInfo>("git.info", { path: cwd });
        if (dead) return;
        if (!info.is_repo || !sameDir(info.root, cwd)) {
          setRepo(null);
          return;
        }
        const root = info.root;
        const trees = await rpc<Worktree[]>("worktree.list", { repo: root });
        if (!dead) setRepo({ root, name: baseName(root), trees, machine });
      } catch { if (!dead) setRepo(null); }
    })();
    return () => { dead = true; };
  }, [machine, cwd, space.branch, space.dirty, tick]);
  return { repo: repo?.machine === machine && sameDir(repo.root, cwd) ? repo : null, reload };
}

function openWorktree(path: string) {
  patchChangesUi({ path, file: null, stage: "list", confirm: false });
  allActions.show("changes");
}

/** One worktree row: branch, agent state, post-run checks, changed-file count. */
function WorktreeRow({ tree, agents, repo, spaceId, isMain, reload }: { tree: Worktree; agents: Pane[]; repo: RepoRef; spaceId: string; isMain: boolean; reload: () => void }) {
  const hasPage = useBrowserUi((s) => { const u = s.bySpace[worktreeBrowserKey(spaceId, tree.path)]; return !!(u?.proxy || u?.page); });
  const summary = useStore((s) => checkForFolder(s.raw.checks, tree.path));
  const kind = agentsIndicatorKind(agents);
  const badge = kind === "working" ? null : checkBadge(summary); // a running agent makes the last result stale
  return (
    <button className={"srow wt-row" + (isMain && !agents.length && !tree.changes ? " idle" : "")} title={tree.path} onClick={() => openWorktree(tree.path)}
      onContextMenu={(e) => openContextMenu(e, [
        { label: "Open browser here", run: () => openWorktreeBrowser(spaceId, tree.path) },
        { label: "Agent here", run: () => hooks.openNewAgent({ cwd: tree.path, machine: repo.machine }) },
        ...(isMain ? [] : [{ label: "Remove worktree…", danger: true, run: () => void removeWorktree(repo, tree, reload) }]),
      ])}>
      <span className="wt-ico" aria-hidden="true">{isMain ? "⌂" : "⎇"}</span>
      <span className="trunc grow">{tree.branch || "(detached)"}</span>
      <span className="git">
        {tree.changes ? <span className="gb-dirty" title={`${tree.changes} uncommitted files`}>{`${tree.changes} ●`}</span> : null}
        {hasPage ? <span title="A page is open in the Browser for this worktree">🌐</span> : null}
        {badge ? <span className={`pill ${badge.tone}`} title={badge.title}>{badge.text}</span> : null}
      </span>
      {paneIndicator(kind)}
    </button>
  );
}

/** Everything under one space: repo -> worktree -> agent rows, then agents outside any worktree and the space's chats. */
export function SpaceWorktreeTree({ space, chats }: { space: Space; chats: Chat[] }) {
  const { repo, reload } = useSpaceRepo(space);
  const panes = useStore((s) => s.panes);
  const focused = useStore((s) => s.ui.focusedPane);
  const agents = panes.filter((p) => p.space_id === space.id && p.kind !== "shell");
  const trees = repo?.trees.filter((t) => !t.missing) ?? [];
  const byTree = agentsByWorktree(trees.map((t) => t.path), agents);
  const inTree = new Set([...byTree.values()].flat());
  const loose = agents.filter((p) => !inTree.has(p));
  const stale = repo ? repo.trees.length - trees.length : 0;
  if (!repo && !agents.length && !chats.length) return null;
  return (
    <div className="wtree">
      {repo && <>
        {trees.map((t) => (
          <div key={t.path}>
            <WorktreeRow tree={t} agents={byTree.get(t.path) || []} repo={repo} spaceId={space.id} isMain={t === repo.trees[0]} reload={reload} />
            <div className="wt-agents">{(byTree.get(t.path) || []).map((p) => <SidebarAgentRow key={p.id} pane={p} on={focused === p.id} />)}</div>
          </div>
        ))}
        <button className="srow ghost" onClick={() => void createWorktree(repo, reload)}
          onContextMenu={(e) => openContextMenu(e, [
            { label: "New worktree…", run: () => void createWorktree(repo, reload) },
            ...(stale ? [{ label: `Clean up ${stale} deleted`, run: () => void pruneWorktrees(repo, stale, reload) }] : []),
          ])}>+ New worktree</button>
      </>}
      {loose.map((p) => <SidebarAgentRow key={p.id} pane={p} on={focused === p.id} />)}
      <ChatRowList chats={chats} />
    </div>
  );
}

// Worktree operations used by the sidebar tree: create (with dialog), remove (with confirm), prune.
import { allActions } from "../actions/build-actions";
import { hooks } from "../actions/feature-hooks";
import { setBrowserWorktree } from "../browser/browser-store";
import { conn } from "../core/connection";
import { errorToast, toast } from "../core/toast-store";
import { patchChangesUi } from "../changes/changes-store";
import type { Worktree } from "../changes/use-changes-data";
import { confirmBox } from "../overlays/modal-dialogs";
import { askNewWorktree } from "./new-worktree-dialog";

export interface RepoRef { root: string; name: string; trees: Worktree[]; machine: string | null }
type Reload = () => void;

const call = (machine: string | null, method: string, params: Record<string, unknown>) =>
  conn.rpc(method, machine ? { ...params, machine } : params);

export async function createWorktree(repo: RepoRef, reload: Reload): Promise<void> {
  const answer = await askNewWorktree(repo.name, repo.trees[0]?.branch || "main");
  if (!answer) return;
  try {
    const r = await call(repo.machine, "worktree.create", { repo: repo.root, task: answer.task, base: answer.base }) as { branch: string; path: string };
    toast(`Created ${r.branch}`);
    reload();
    if (answer.agent) hooks.openNewAgent({ cwd: r.path, machine: repo.machine });
  } catch (e) { errorToast(e); }
}

/** Show the Browser view on this worktree's own page (its state is kept apart from the space's and other worktrees'). */
export function openWorktreeBrowser(spaceId: string, path: string): void {
  setBrowserWorktree(spaceId, path);
  allActions.show("browser");
}

export async function removeWorktree(repo: RepoRef, tree: Worktree, reload: Reload): Promise<void> {
  const dirty = tree.changes ? `\n\nIt has ${tree.changes} uncommitted files, so Drover will refuse to delete it.` : "";
  if (!await confirmBox("Remove worktree", `Remove “${tree.branch || tree.path}”?\n${tree.path} will be deleted.${dirty}`, "Remove", true)) return;
  try {
    await call(repo.machine, "worktree.remove", { path: tree.path });
    patchChangesUi({ path: null, confirm: false });
    reload();
  } catch (e) { errorToast(e); }
}

export async function pruneWorktrees(repo: RepoRef, count: number, reload: Reload): Promise<void> {
  try {
    await call(repo.machine, "worktree.prune", { repo: repo.root });
    toast("Cleaned up", `${count} stale worktree${count > 1 ? "s" : ""} removed from git's list`);
    reload();
  } catch (e) { errorToast(e); }
}

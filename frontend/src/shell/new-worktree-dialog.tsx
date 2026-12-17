// "New worktree" dialog for one repo: task name (becomes the branch), base branch, optional agent right after.
import { closeModal, openModal } from "../overlays/modal-store";

export interface NewWorktreeAnswer { task: string; base: string; agent: boolean }

/** Resolves with the answer, or null when cancelled or the task name is empty. */
export function askNewWorktree(repoName: string, defaultBase: string): Promise<NewWorktreeAnswer | null> {
  return new Promise((resolve) => {
    let settled = false;
    let modalId = 0;
    const task = { current: null as HTMLInputElement | null };
    const base = { current: null as HTMLInputElement | null };
    const agent = { current: null as HTMLInputElement | null };
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      closeModal(modalId);
      const t = task.current?.value.trim() ?? "";
      resolve(ok && t ? { task: t, base: base.current?.value.trim() || defaultBase, agent: !!agent.current?.checked } : null);
    };
    const enter = (e: { key: string }) => { if (e.key === "Enter") finish(true); };
    const { id } = openModal({
      title: `New worktree in ${repoName}`,
      body: (
        <div className="mbody">
          <label className="lab">Task name (becomes the branch)</label>
          <input ref={(el) => { task.current = el; }} className="in" autoFocus aria-label="Task name" onKeyDown={enter} />
          <label className="lab" style={{ marginTop: 10 }}>Branch from</label>
          <input ref={(el) => { base.current = el; }} className="in mono" defaultValue={defaultBase} aria-label="Base branch" onKeyDown={enter} />
          <label className="row" style={{ marginTop: 12, gap: 8 }}>
            <input ref={(el) => { agent.current = el; }} type="checkbox" defaultChecked />Open an agent in it
          </label>
        </div>
      ),
      foot: (
        <>
          <span className="grow" />
          <button className="btn" onClick={() => finish(false)}>Cancel</button>
          <button className="btn pri" onClick={() => finish(true)}>Create</button>
        </>
      ),
      onClose: () => finish(false),
    });
    modalId = id;
  });
}

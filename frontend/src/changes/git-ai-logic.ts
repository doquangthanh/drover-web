// Pure helpers for the commit / PR dialogs that can draft their text with the user's own claude.

export const SUBJECT_LIMIT = 72;

/** A hint when the first line is longer than the usual limit, else null. */
export function subjectWarning(message: string): string | null {
  const n = (message.split("\n")[0] ?? "").trim().length;
  return n > SUBJECT_LIMIT ? `The first line is ${n} characters; ${SUBJECT_LIMIT} or fewer reads best.` : null;
}

/** Params for `git.pr`: an empty title leaves it to `gh pr create --fill`. */
export function prParams(title: string, body: string): { title?: string; body?: string } {
  const t = title.trim();
  return t ? { title: t, body: body.trim() } : {};
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Why the Draft button is off, or null when it can be used. `available` is null while still asking. */
export function draftHint(available: boolean | null): string | null {
  if (available === null) return "Checking for Claude Code…";
  return available ? null : "Drafting needs Claude Code on the machine that holds this folder";
}

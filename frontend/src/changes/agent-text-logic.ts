// Pure helpers: the text that goes to an agent when a failed check or PR feedback is sent to it (unit-tested).

export interface PrCheck { name: string; state: "failing" | "pending" | "passing"; link: string }
export interface PrComment { path: string; line: number; author: string; body: string; outdated: boolean }
export interface PrFeedback { pr: { number: number; url: string }; checks: PrCheck[]; comments: PrComment[] }

const MAX_OUTPUT_LINES = 60;
const MAX_OUTPUT_CHARS = 4000;
const MAX_BODY_CHARS = 600;

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

/** The end of a check's output: what failed is at the bottom. */
export function tailOutput(output: string): string {
  const text = output.trimEnd().split("\n").slice(-MAX_OUTPUT_LINES).join("\n");
  return text.length > MAX_OUTPUT_CHARS ? "…" + text.slice(-MAX_OUTPUT_CHARS) : text;
}

export function formatCheckFailure(name: string, command: string[], output: string): string {
  const cmd = command.length ? ` (${command.join(" ")})` : "";
  return `The check "${name}"${cmd} failed. Its output:\n\`\`\`\n${tailOutput(output)}\n\`\`\`\nPlease fix it.\n`;
}

export const failingChecks = (checks: PrCheck[]): PrCheck[] => checks.filter((c) => c.state === "failing");

export function formatCheck(c: PrCheck): string {
  return `CI check "${c.name}" is failing${c.link ? `: ${c.link}` : ""}`;
}

export function formatComment(c: PrComment): string {
  const where = c.path ? `${c.path}${c.line ? `:${c.line}` : ""}` : "(general)";
  return `${where}${c.author ? ` (@${c.author})` : ""}${c.outdated ? " [outdated]" : ""}: ${clip(c.body.replace(/\s+/g, " "), MAX_BODY_CHARS)}`;
}

/** Everything open on the pull request, as one message; "" when there is nothing to fix. */
export function formatFeedback(f: PrFeedback): string {
  const checks = failingChecks(f.checks), comments = f.comments;
  if (!checks.length && !comments.length) return "";
  const parts = [`Please fix these on pull request #${f.pr.number}${f.pr.url ? ` (${f.pr.url})` : ""}:`];
  if (checks.length) parts.push("", "Failing CI checks:", ...checks.map((c) => `- ${formatCheck(c)}`));
  if (comments.length) parts.push("", "Unresolved review comments:", ...comments.map((c) => `- ${formatComment(c)}`));
  return parts.join("\n") + "\n";
}

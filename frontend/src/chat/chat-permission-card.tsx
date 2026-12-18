// The agent asks before doing something: a card with the command or change and three buttons
// (Yes, Yes and don't ask again, No). The keys 1/2/3 and Esc pick while the card has focus.
import type { KeyboardEvent } from "react";
import { chatActions } from "./chat-actions";
import { permissionQuestion, toolSummary, editDiff } from "./chat-logic";
import type { PermissionItem } from "./chat-types";
import { DiffView } from "./chat-tool-card";

export function PermissionCard({ chatId, item }: { chatId: string; item: PermissionItem }) {
  const pending = item.status === "pending";
  const diff = editDiff(item.tool, item.input);
  const command = item.tool === "Bash" ? String(item.input.command ?? "") : "";
  const subject = toolSummary(item.tool, item.input);
  const choices: [string, () => void][] = [
    ["Yes", () => chatActions.answerPermission(chatId, item.id, true)],
    ["Yes, don't ask again", () => chatActions.answerPermission(chatId, item.id, true, true)],
    ["No", () => chatActions.answerPermission(chatId, item.id, false)],
  ];
  const onKey = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (n >= 1 && n <= choices.length) { e.preventDefault(); choices[n - 1][1](); }
    else if (e.key === "Escape") { e.preventDefault(); choices[2][1](); }
  };
  if (!pending) {
    return (
      <div className={"tl tl-perm-done " + item.status}>
        <span className="dim">{item.tool}{subject ? ` ${subject}` : ""} · {item.status === "allowed" ? "allowed" : "denied"}</span>
      </div>
    );
  }
  return (
    <div className="perm-card" role="alertdialog" aria-label={permissionQuestion(item)} onKeyDown={onKey}>
      <div className="perm-title">{item.tool === "Bash" ? "Run command" : item.tool}</div>
      {command ? <pre className="perm-cmd">{command}</pre> : diff ? <DiffView lines={diff} /> : subject ? <div className="perm-cmd">{subject}</div> : null}
      {item.detail ? <div className="dim">{item.detail}</div> : null}
      <div className="perm-q">{item.title || permissionQuestion(item)}</div>
      <div className="perm-actions">
        {choices.map(([label, run], i) => (
          <button key={label} className={"perm-btn" + (i === 0 ? " primary" : "")} autoFocus={i === 0} onClick={run} title={`Key ${i + 1}`}>{label}</button>
        ))}
      </div>
    </div>
  );
}

import claude from "@lobehub/icons-static-svg/icons/claude-color.svg";
import claudeCode from "@lobehub/icons-static-svg/icons/claudecode-color.svg";
import codex from "@lobehub/icons-static-svg/icons/codex-color.svg";
import gemini from "@lobehub/icons-static-svg/icons/gemini-color.svg";
import opencode from "@lobehub/icons-static-svg/icons/opencode.svg";
import { Icon } from "./icon";

const logos = new Map([
  ["claude", claudeCode], ["claude-code", claudeCode], ["claude-chat", claude],
  ["codex", codex], ["gemini", gemini], ["opencode", opencode],
]);

export function KindIcon({ kind = "" }: { kind?: string }) {
  const key = kind.toLowerCase();
  const logo = logos.get(key);
  // The monochrome OpenCode mark follows the foreground in every theme.
  if (logo && key === "opencode") {
    const mask = `url("${logo}") center / contain no-repeat`;
    return <span className="ic" style={{ background: "currentColor", mask, WebkitMask: mask }} aria-hidden="true" />;
  }
  if (logo) return <img className="ic" src={logo} alt="" draggable={false} />;
  return <Icon name={key === "shell" ? "terminal" : key === "sub" ? "sub" : "agent"} cls="ic" />;
}

// A short topic from what the user typed, used to name agents and chats that still carry a generic name.

const SKIP = /^(?:yes|no|ok|okay|continue|go on|keep going|thanks|thank you|tiếp đi|tiếp tục|đồng ý|được|ừ|cảm ơn)[.! ]*$/i;

/** The first ~10 words (58 letters at most) of a prompt, or null when it says nothing about the task
 *  (too short, a /command, !shell or @file, or a plain "ok" / "tiếp đi"). */
export function promptTopic(prompt: string): string | null {
  const text = prompt.trim().split("\n")[0].trim().replace(/^(?:please|hãy|vui lòng)\s+/i, "");
  if (text.length < 5 || /^[/!@]/.test(text) || SKIP.test(text)) return null;
  const words = text.split(/\s+/).slice(0, 10).join(" ");
  return Array.from(words).slice(0, 58).join("");
}

/** The name the daemon gives a chat it was not told to name: its folder's name, or "chat". */
export function isDefaultChatName(name: string, cwd: string): boolean {
  const folder = cwd.split(/[\\/]/).filter(Boolean).pop() ?? "";
  return name === "chat" || name === Array.from(folder).slice(0, 60).join("");
}

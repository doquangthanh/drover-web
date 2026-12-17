// Use the same profile for local and remote agents unless this device explicitly overrides it.
export const defaultTerminalFont = { family: "DejaVu Sans Mono", size: 14, fontWeight: 600, lineHeight: 1 } as const;

export interface TerminalFont { family: string; size: number }

const KEY = "drover-terminal-font";
const listeners = new Set<() => void>();
let cached: TerminalFont | null = null;

function stored(): Partial<TerminalFont> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return typeof raw === "object" && raw ? raw : {};
  } catch { return {}; }
}

function clampSize(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? Math.min(40, Math.max(8, Math.round(v))) : 0;
}

/** Effective terminal profile. Stable object for useSyncExternalStore. */
export function chosenTerminalFont(): TerminalFont {
  if (!cached) {
    const own = stored();
    cached = {
      family: (typeof own.family === "string" && own.family.trim()) || defaultTerminalFont.family,
      size: clampSize(own.size) || defaultTerminalFont.size,
    };
  }
  return cached;
}

/** What the device has overridden (for the Settings form). */
export function ownTerminalFont(): Partial<TerminalFont> { return stored(); }

/** CSS font-family list for xterm: the chosen font first, monospace as the fallback. */
export function terminalFontFamily(): string {
  const { family } = chosenTerminalFont();
  const quoted = family ? `"${family.replace(/["\\]/g, "")}", ` : "";
  return `${quoted}ui-monospace, monospace`;
}

export function terminalFontSize(): number { return chosenTerminalFont().size; }

export function onTerminalFontChange(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }
const notify = () => { cached = null; listeners.forEach((fn) => fn()); };

/** Save this device's choice; null clears it (back to the default profile). */
export function setTerminalFont(font: Partial<TerminalFont> | null): void {
  try {
    if (font) localStorage.setItem(KEY, JSON.stringify({ family: font.family?.trim() || "", size: clampSize(font.size) }));
    else localStorage.removeItem(KEY);
  } catch { /* private mode: applies for this session only */ }
  notify();
}

import { describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storage.get(key),
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
});
const tf = await import("./terminal-font");

describe("terminal font", () => {
  it("defaults to the agent terminal profile", () => {
    expect(tf.terminalFontFamily()).toBe('"DejaVu Sans Mono", ui-monospace, monospace');
    expect(tf.terminalFontSize()).toBe(14);
  });
  it("applies and resets device overrides and tells listeners", () => {
    const seen = vi.fn();
    const off = tf.onTerminalFontChange(seen);
    tf.setTerminalFont({ family: "Ubuntu Mono", size: 17 });
    off();
    expect(seen).toHaveBeenCalledOnce();
    expect(tf.terminalFontFamily()).toBe('"Ubuntu Mono", ui-monospace, monospace');
    expect(tf.terminalFontSize()).toBe(17);
    tf.setTerminalFont(null);
    expect(tf.chosenTerminalFont()).toEqual({ family: "DejaVu Sans Mono", size: 14 });
  });
  it("clamps silly sizes and strips quotes from the family", () => {
    tf.setTerminalFont({ family: 'Bad"Font', size: 400 });
    expect(tf.terminalFontFamily()).toBe('"BadFont", ui-monospace, monospace');
    expect(tf.terminalFontSize()).toBe(40);
  });
});

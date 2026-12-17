import { describe, expect, it } from "vitest";
import { pickToken, shouldRegisterSw, tokenFromInput } from "./pwa-logic";

describe("pwa token", () => {
  it("prefers the URL, then the tab, and uses the remembered token only in the installed app", () => {
    expect(pickToken({ url: "u", session: "s", stored: "x", standalone: true })).toBe("u");
    expect(pickToken({ url: null, session: "s", stored: "x", standalone: true })).toBe("s");
    expect(pickToken({ url: null, session: null, stored: "x", standalone: true })).toBe("x");
    expect(pickToken({ url: null, session: null, stored: "x", standalone: false })).toBe("");
  });
  it("reads a token from a pasted link or plain text", () => {
    expect(tokenFromInput("  abc ")).toBe("abc");
    expect(tokenFromInput("http://100.1.2.3:7777/?token=a%2Bb#files")).toBe("a+b");
  });
  it("registers the service worker only in a secure browser page", () => {
    expect(shouldRegisterSw({ hasSw: true, secure: true, desktop: false })).toBe(true);
    expect(shouldRegisterSw({ hasSw: true, secure: false, desktop: false })).toBe(false);
    expect(shouldRegisterSw({ hasSw: true, secure: true, desktop: true })).toBe(false);
  });
});

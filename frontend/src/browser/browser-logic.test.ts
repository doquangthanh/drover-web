import { describe, expect, it } from "vitest";
import { desktopOmnibox, parseDesktopAddress, displayUrl, findPorts, parseAddress, parseBrowserHash, pathFromHref, proxySrc, type Proxy } from "./browser-logic";
import { compactPick, formatPick, readPick } from "./design-pick-logic";

describe("parseAddress", () => {
  it("accepts loopback dev servers", () => {
    expect(parseAddress("3000")).toEqual({ port: 3000, path: "/" });
    expect(parseAddress(":5173/x")).toEqual({ port: 5173, path: "/x" });
    expect(parseAddress("http://127.0.0.1:8080/a?b=1#c")).toEqual({ port: 8080, path: "/a?b=1" });
    expect(parseAddress("[::1]:4000")).toEqual({ port: 4000, path: "/" });
  });

  it("refuses other hosts, schemes and bad ports", () => {
    for (const bad of ["", "example.com:80", "10.0.0.1:3000", "https://localhost:3000", "localhost", "localhost:0",
      "localhost:70000", "http://u@localhost:3000", "localhost.evil.com:3000"]) {
      expect(parseAddress(bad), bad).toBeNull();
    }
  });
});

describe("urls", () => {
  const proxy: Proxy = { id: "p", port: 41000, secret: "s+/", target_port: 3000, path: "/" };

  it("builds the iframe address on the UI host", () => {
    expect(proxySrc({ protocol: "http:", hostname: "127.0.0.1" }, proxy, "/a?x=1")).toBe("http://127.0.0.1:41000/a?x=1&__drover_bp=s%2B%2F");
    expect(proxySrc({ protocol: "http:", hostname: "100.64.0.2" }, proxy, "/")).toBe("http://100.64.0.2:41000/?__drover_bp=s%2B%2F");
  });

  it("maps picker locations back to dev-server paths", () => {
    expect(pathFromHref("http://127.0.0.1:41000/cart?q#h", 41000)).toBe("/cart?q#h");
    expect(pathFromHref("https://accounts.example.com/", 41000)).toBeNull();
    expect(displayUrl(3000, "/")).toBe("localhost:3000");
    expect(displayUrl(3000, "/cart")).toBe("localhost:3000/cart");
  });

  it("finds dev-server ports in terminal output, newest first", () => {
    const lines = ["  ➜  Local:   http://localhost:5173/", "ready on 127.0.0.1:3000", "noise 8080", "again localhost:5173"];
    expect(findPorts(lines)).toEqual([5173, 3000]);
    expect(findPorts(lines, [5173])).toEqual([3000]);
  });
});

describe("design pick", () => {
  const raw = {
    url: "http://127.0.0.1:41000/checkout", title: "Shop", tag: "button", name: "button.btn.primary",
    selector: "main > form > button:nth-of-type(2)", text: "Pay now", html: '<button class="btn primary">Pay now</button>',
    parent: "form.checkout", children: ["span.icon"], rect: { x: 40.4, y: 300, width: 120, height: 36 },
    styles: { color: "rgb(255, 255, 255)", "bad key!": "x" }, source: { file: "src/Checkout.tsx", line: 88, column: 5, components: ["PayButton", "Checkout", "App"] },
  };

  it("keeps a valid payload and drops junk", () => {
    const p = readPick(raw)!;
    expect(p.rect.x).toBe(40);
    expect(p.styles).toEqual({ color: "rgb(255, 255, 255)" });
    expect(readPick({ ...raw, tag: "<script>" })).toBeNull();
    expect(readPick(null)).toBeNull();
    expect(readPick({ ...raw, html: "x".repeat(10000) })!.html.length).toBe(4200);
  });

  it("formats one block for the agent", () => {
    const text = formatPick(readPick(raw)!, "localhost:3000/checkout", "make it green");
    expect(text).toBe([
      "[Design Mode] <button.btn.primary> on localhost:3000/checkout",
      "selector: main > form > button:nth-of-type(2)",
      "source: src/Checkout.tsx:88:5",
      "components: App > Checkout > PayButton",
      "box: 120×36 at (40, 300)",
      'text: "Pay now"',
      "styles: color: rgb(255, 255, 255)",
      "parent: form.checkout · children: span.icon",
      "html:", "```html", '<button class="btn primary">Pay now</button>', "```",
      "Change: make it green",
    ].join("\n"));
    expect(formatPick(readPick({ ...raw, source: {} })!, "x").endsWith("```\n")).toBe(true);
  });

  it("makes one line that names the details file", () => {
    const extras = { screenshot: "/s/shot.png", thumb: null, console: [], network: [], note: null };
    expect(compactPick(readPick(raw)!, "localhost:3000/checkout", "/s/picks/1.md", "make it green", extras)).toBe(
      "[Design Mode] <button.btn.primary> on localhost:3000/checkout src/Checkout.tsx:88:5 — details: /s/picks/1.md, screenshot: /s/shot.png\nChange: make it green");
    expect(compactPick(readPick({ ...raw, source: {} })!, "x", "/d.md", "", extras, { shot: false, console: true, network: true })).toBe(
      "[Design Mode] <button.btn.primary> on x selector: main > form > button:nth-of-type(2) — details: /d.md\n");
  });
});

describe("browser hash", () => {
  it("reads the native window's link", () => {
    expect(parseBrowserHash("#browser?space=s1&url=localhost%3A5173%2Fx")).toEqual({ space: "s1", url: "localhost:5173/x" });
    expect(parseBrowserHash("#browser?space=s1")).toEqual({ space: "s1", url: "" });
    expect(parseBrowserHash("#browser?space=s1&url=example.com%3A80")).toBeNull();
    expect(parseBrowserHash("#files?space=s1&file=a")).toBeNull();
  });
});

describe("desktop window addresses", () => {
  it("accepts any http(s) page and fills in the scheme", async () => {
    const { parseDesktopAddress, displayPageUrl } = await import("./browser-logic");
    expect(parseDesktopAddress("5173")).toBe("http://localhost:5173/");
    expect(parseDesktopAddress("localhost:3000/cart?x=1")).toBe("http://localhost:3000/cart?x=1");
    expect(parseDesktopAddress("example.com/docs")).toBe("https://example.com/docs");
    expect(parseDesktopAddress("http://10.0.0.5:8080/")).toBe("http://10.0.0.5:8080/");
    expect(parseDesktopAddress("https://app.test/a#b")).toBe("https://app.test/a#b");
    for (const bad of ["", "file:///etc/passwd", "javascript:alert(1)", "https://u:p@x.com/", "a b", "ftp://x.com"]) {
      expect(parseDesktopAddress(bad), bad).toBeNull();
    }
    expect(displayPageUrl("http://localhost:5173/")).toBe("localhost:5173");
    expect(displayPageUrl("http://localhost:5173/cart")).toBe("localhost:5173/cart");
    expect(displayPageUrl("https://example.com/")).toBe("https://example.com");
  });
});

describe("desktop page events", () => {
  it("keep the space's Browser state in step with its page", async () => {
    const { onDesktopPageEvent } = await import("./desktop-page-events");
    const { getBrowserUi } = await import("./browser-store");
    onDesktopPageEvent({ tab: "s9", drover: "location", href: "http://localhost:5173/cart", canBack: true });
    expect(getBrowserUi("s9")).toMatchObject({ page: "http://localhost:5173/cart", address: "localhost:5173/cart", canBack: true, canForward: false });
    onDesktopPageEvent({ tab: "s9", drover: "ready" });
    expect(getBrowserUi("s9").ready).toBe(true);
    onDesktopPageEvent({ tab: "s9", drover: "design", on: true });
    onDesktopPageEvent({ tab: "s9", drover: "pick", payload: { junk: true } });
    expect(getBrowserUi("s9")).toMatchObject({ design: true, pick: null });
    onDesktopPageEvent({ tab: "s9", drover: "error", message: "ERR_CONNECTION_REFUSED (http://localhost:5173/)" });
    expect(getBrowserUi("s9")).toMatchObject({ ready: false, error: "ERR_CONNECTION_REFUSED (http://localhost:5173/)" });
    onDesktopPageEvent({ tab: "s9", drover: "location", href: "chrome-error://chromewebdata/", canBack: true });
    expect(getBrowserUi("s9").address).toBe("localhost:5173/cart");
    expect(getBrowserUi("other").page).toBeNull();
  });
});

describe("pick extras (desktop window)", () => {
  it("are checked and only the chosen ones go into the text", async () => {
    const { readExtras, formatPick, readPick } = await import("./design-pick-logic");
    expect(readExtras(null)).toBeNull();
    const x = readExtras({ screenshot: "/s/browser-shots/shot-1-s2.png", thumb: "javascript:x", console: ["error: boom", 5], network: ["404 GET http://x/a.png"], note: "" })!;
    expect(x).toEqual({ screenshot: "/s/browser-shots/shot-1-s2.png", thumb: null, console: ["error: boom"], network: ["404 GET http://x/a.png"], note: null });
    const pick = readPick({ tag: "button", selector: "form > button", rect: { x: 1, y: 2, width: 3, height: 4 } })!;
    const all = formatPick(pick, "localhost:5173", "make it blue", x);
    expect(all).toContain("screenshot: /s/browser-shots/shot-1-s2.png\nconsole (1):\n- error: boom\nfailed requests (1):\n- 404 GET http://x/a.png\nChange: make it blue");
    const some = formatPick(pick, "localhost:5173", "", x, { shot: false, console: true, network: false });
    expect(some).toContain("- error: boom");
    expect(some).not.toContain("screenshot:");
    expect(some).not.toContain("failed requests");
    expect(formatPick(pick, "localhost:5173")).not.toContain("console");
  });
});

describe("desktop address bar", () => {
  it("searches single words, Vietnamese text and literal punctuation", () => {
    for (const query of ["drover", "thời tiết hôm nay", "C++ & C#?", "site:example.com tài liệu", "node.js tutorial"]) {
      const target = new URL(desktopOmnibox("  " + query + "  ")!);
      expect(target.origin + target.pathname).toBe("https://www.google.com/search");
      expect(target.searchParams.get("q")).toBe(query);
    }
  });
  it("keeps domains, URLs, loopback addresses and ports as navigation", () => {
    for (const address of ["example.com", "github.com/a/b", "https://example.org/a?q=b", "localhost:3000", ":5173", "8080", "[::1]:3000"]) {
      expect(desktopOmnibox(address)).toBe(parseDesktopAddress(address));
    }
  });
  it("never searches credentials, disallowed URLs or malformed ports", () => {
    for (const invalid of [" ", "file:///etc/hosts", "/home/me/notes", "javascript:alert(1)", "https://user:pass@example.org", "user:pass@example.org", "localhost:99999", "a".repeat(4097)]) {
      expect(desktopOmnibox(invalid)).toBeNull();
    }
  });
});

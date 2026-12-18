import { describe, expect, it } from "vitest";
import { browserOpenParams, normalizeUrl, urlFromQuery } from "./browser-tab-logic";

describe("browser tabs in groups", () => {
  it("accepts http(s) addresses only", () => {
    expect(normalizeUrl("localhost:3000/x")).toBe("http://localhost:3000/x");
    expect(normalizeUrl("HTTPS://example.com")).toBe("https://example.com");
    expect(normalizeUrl("[::1]:5173")).toBe("http://[::1]:5173");
    for (const bad of ["", "a b", "javascript:alert(1)", "file:///etc/passwd", "data:text/html,x", "mailto:a@b", "ftp://x", "ex ample.com", "x\u0007y"]) {
      expect(normalizeUrl(bad), bad).toBeNull();
    }
  });

  it("treats only clear addresses as URLs in quick open", () => {
    expect(urlFromQuery("localhost:5173")).toBe("http://localhost:5173");
    expect(urlFromQuery("https://docs.rs")).toBe("https://docs.rs");
    expect(urlFromQuery("www.example.com")).toBe("http://www.example.com");
    expect(urlFromQuery("main.rs")).toBeNull();
    expect(urlFromQuery("two")).toBeNull();
  });

  it("opens with the default props and title", () => {
    expect(browserOpenParams("s1", "http://localhost:5173/cart")).toEqual({ space: "s1", kind: "browser", props: { url: "http://localhost:5173/cart" }, title: "localhost:5173" });
  });
});

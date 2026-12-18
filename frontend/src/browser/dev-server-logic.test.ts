import { describe, expect, it } from "vitest";
import { followStep, launchConfigs, packageScripts, paneServers, parseJsonc, runningTabOf, serverUrls, shq } from "./dev-server-logic";

describe("dev servers seen in terminals", () => {
  it("reads the URLs servers print, not the ones people type", () => {
    const lines = [
      "  VITE v5.0.0  ready in 300 ms",
      "  ➜  Local:   http://localhost:5173/",
      "  ➜  Network: http://192.168.1.4:5173/",
      "Serving HTTP on 0.0.0.0 port 8000 (http://0.0.0.0:8000/) ...",
      "$ curl http://localhost:9999/api",
      "- Local:        http://127.0.0.1:3000.",
      "drover at http://127.0.0.1:41234/",
      "- error: ReferenceError: x is not defined (http://localhost:47123/:5)",
      "501 POST http://localhost:47123/api/pay",
      "I opened http://localhost:4000/ to check the page",
    ];
    expect(serverUrls(["drover listening on http://127.0.0.1:41234/"], [41234])).toEqual([]);
    expect(serverUrls(lines, [41234]).map((s) => s.url)).toEqual(["http://localhost:5173/", "http://localhost:8000/", "http://127.0.0.1:3000/"]);
  });

  it("opens a new URL, reloads when the same one is printed again", () => {
    const a = paneServers(["Local: http://localhost:5173/"]);
    expect(followStep(undefined, a)).toEqual({ open: "http://localhost:5173/" });
    expect(followStep(a, a)).toEqual({});
    const again = paneServers(["Local: http://localhost:5173/", "restart", "Local: http://localhost:5173/"]);
    expect(followStep(a, again)).toEqual({ reload: true });
    expect(followStep(again, paneServers(["Local: http://localhost:5174/"]))).toEqual({ open: "http://localhost:5174/" });
    expect(followStep(a, paneServers(["nothing"]))).toEqual({});
  });
});

describe("dev server configurations", () => {
  it("reads launch.json with comments and trailing commas", () => {
    const json = parseJsonc(`{
      // Claude Code Desktop format
      "version": "0.0.1",
      "configurations": [
        { "name": "web", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev", "--", "--port", "5173"], "port": 5173, "cwd": "apps/web",
          "env": { "API": "http://x//y", "bad-name": "z" }, },
        /* a node program */
        { "name": "api", "program": "server.js", "args": ["--name", "it's"] },
        { "name": "empty" },
      ],
    }`);
    expect(launchConfigs(json)).toEqual([
      { name: "web", command: "cd apps/web && API=http://x//y npm run dev -- --port 5173", port: 5173, source: "launch.json" },
      { name: "api", command: `node server.js --name 'it'\\''s'`, port: null, source: "launch.json" },
    ]);
    expect(parseJsonc("{ nope")).toBeNull();
    expect(launchConfigs({})).toEqual([]);
  });

  it("offers package.json scripts with the right package manager", () => {
    const pkg = { scripts: { dev: "vite", build: "vite build", preview: "vite preview" } };
    expect(packageScripts(pkg, ["package.json"]).map((c) => c.command)).toEqual(["npm run dev", "npm run preview"]);
    expect(packageScripts(pkg, ["pnpm-lock.yaml"]).map((c) => c.command)).toEqual(["pnpm dev", "pnpm preview"]);
    expect(packageScripts({}, [])).toEqual([]);
  });

  it("quotes shell words", () => {
    expect(shq("run")).toBe("run");
    expect(shq("a b;rm -rf /")).toBe("'a b;rm -rf /'");
    expect(shq("$(x)")).toBe("'$(x)'");
  });
});

describe("following dev servers", async () => {
  const { planFollow, unwrapLines } = await import("./dev-server-logic");
  it("joins lines cut at the pane width", () => {
    expect(unwrapLines("Serving on (http://127.0.0.1\n:47128/) ...\nnext", 28)).toEqual(["Serving on (http://127.0.0.1:47128/) ...", "next"]);
    expect(unwrapLines("a\nb", undefined)).toEqual(["a", "b"]);
  });
  const base = { first: false, empty: false, followed: true, followPane: "%1" };
  it("follows its own pane, and a pane that starts a server now", () => {
    expect(planFollow({ ...base, first: true, empty: true, followPane: null }, [{ pane: "%1", last: "http://localhost:3000/" }, { pane: "%2", last: null }]))
      .toEqual({ open: "http://localhost:3000/", pane: "%1" });
    expect(planFollow({ ...base, first: true }, [{ pane: "%2", last: "http://localhost:4000/", open: "http://localhost:4000/" }])).toBeNull(); // first look: no change
    expect(planFollow(base, [{ pane: "%1", last: "http://localhost:3001/", open: "http://localhost:3001/" }])).toEqual({ open: "http://localhost:3001/", pane: "%1" });
    expect(planFollow(base, [{ pane: "%1", last: "http://localhost:3000/", reload: true }])).toEqual({ reload: true });
    expect(planFollow(base, [{ pane: "%1", last: "http://localhost:3000/" }, { pane: "%9", last: "http://localhost:5000/", open: "http://localhost:5000/" }]))
      .toEqual({ open: "http://localhost:5000/", pane: "%9" });
    expect(planFollow(base, [{ pane: "%1", last: "http://localhost:3000/" }, { pane: "%2", last: "http://localhost:4000/" }])).toBeNull(); // nothing new
  });
  it("leaves a page opened by hand alone", () => {
    expect(planFollow({ ...base, followed: false }, [{ pane: "%9", last: "http://localhost:5000/", open: "http://localhost:5000/" }])).toBeNull();
  });
});

describe("running configurations", () => {
  const c = { name: "docs", command: "npm run docs", port: null, source: "launch.json" as const };
  it("finds the tab by its live pane, even when the tab was renamed", () => {
    const tabs = [{ id: "t1", name: "shell" }, { id: "t2", name: "renamed" }];
    expect(runningTabOf(c, tabs, [{ command: "npm run docs", tab_id: "t2", state: "running" }])).toBe("t2");
  });
  it("falls back to the tab name, and ignores exited panes of closed tabs", () => {
    expect(runningTabOf(c, [{ id: "t3", name: "docs" }], [{ command: "npm run docs", tab_id: "gone", state: "running" }])).toBe("t3");
    expect(runningTabOf(c, [{ id: "t1", name: "shell" }], [{ command: "npm run docs", tab_id: "t1", state: "exited" }])).toBeNull();
  });
});

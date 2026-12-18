import { Icon } from "../ui/atoms/icon";
// Browser: a page with Design Mode (click an element, it goes to an agent as text: selector, html, styles, source
// file when known). In the desktop window it is a real page (any http(s) address, desktop-page-frame.tsx); in a
// browser or phone, a dev server of this machine in an iframe through the daemon's proxy (its own origin).
// Beside a docked agent (wide screens, like Claude Desktop: agent on the left, page on the right) a click on an
// element is added to that agent's prompt at once and Design stays on; on a phone the pick bar asks first.
import { useEffect, useMemo, useRef } from "react";
import type { Space } from "../core/protocol-types";
import { useStore } from "../core/store";
import { useIsPhone } from "../core/viewport";
import { AgentDock, dockedPane } from "../files/agent-dock";
import { pickAgentPane } from "../files/send-to-agent-logic";
import { useInSidePanel } from "../shell/side-panel-store";
import { DEFAULT_UI, useFilesUi } from "../files/files-store";
import { sortedPanesOf } from "../shell/shell-logic";
import { recentLines } from "../terminals/terminal-registry";
import { closePage, openAddress, reloadPage, sendPick } from "./browser-actions";
import { desktopOmnibox, displayUrl, findPorts, pathFromHref, proxySrc } from "./browser-logic";
import { DEFAULT_BROWSER, getBrowserUi, patchBrowserUi, setBrowserWorktree, useBrowserUi, useBrowserWorktree } from "./browser-store";
import { worktreeBrowserKey } from "./worktree-browser-logic";
import { baseName } from "../overlays/folder-picker-logic";
import { DesignPickBar } from "./design-pick-bar";
import { desktopBrowser } from "./desktop-bridge";
import { DesktopPageFrame } from "./desktop-page-frame";
import { openDevServersMenu } from "./dev-servers-menu";
import { useDevServerFollow } from "./dev-server-watch";
import { readPick } from "./design-pick-logic";

function PortChips({ space, uiKey }: { space: Space; uiKey: string }) {
  const panes = useStore((s) => s.panes);
  const ports = useMemo(() => findPorts(sortedPanesOf(panes, space.id).flatMap((p) => recentLines(p.id))), [panes, space.id]);
  return (
    <div className="bw-empty meta">
      {desktopBrowser() && <p>Search Google or enter a web address in the bar above.</p>}
      <p>The app opens here by itself when a dev server in this space prints its address (an agent running
        <span className="mono"> npm run dev</span>, or you). Or type a port above, start one from <b>Dev servers</b>, or pick one seen in your terminals.</p>
      {ports.length ? <div className="row bw-chips">{ports.map((port) => (
        <button key={port} className="btn sm" onClick={() => { void openAddress(uiKey, String(port), true); }}>localhost:{port}</button>
      ))}</div> : null}
      <p>Then turn on <b>Design</b> and click an element: it goes to the agent with its selector, HTML, styles and source file.</p>
      <p className="bw-fine">{desktopBrowser() ? "Any http(s) address works here, and Design Mode works on any page."
        : "Only dev servers on the machine running drover-server. Not for sites on the internet."}</p>
    </div>
  );
}

/** `uiKey`: the page this view drives (the space, or one worktree of it: `worktree` is its folder). */
function BrowserBody({ space, uiKey, worktree, standalone }: { standalone?: boolean; space: Space; uiKey: string; worktree: string | null }) {
  const ui = useBrowserUi((s) => s.bySpace[uiKey]) ?? DEFAULT_BROWSER;
  const filesUi = useFilesUi((s) => s.bySpace[space.id]) ?? DEFAULT_UI;
  const phone = useIsPhone();
  const desktop = desktopBrowser();
  const frame = useRef<HTMLIFrameElement>(null);
  const patch = (p: Parameters<typeof patchBrowserUi>[1]) => patchBrowserUi(uiKey, p);
  // The frame address changes only on (re)load; in-page navigation is reported by the picker and kept in `path`.
  const src = useMemo(() => (ui.proxy ? proxySrc(location, ui.proxy, getBrowserUi(uiKey).path) : null),
    [ui.proxy, ui.loadKey, uiKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const origin = src ? new URL(src).origin : null;
  const post = (msg: object) => { if (origin) frame.current?.contentWindow?.postMessage(msg, origin); };
  const inPanel = useInSidePanel(); // beside the agent in the centre: no dock of its own, picks go to that agent
  const docked = useStore((s) => (inPanel ? pickAgentPane(s.panes, space.id, s.ui.focusedPane)
    : dockedPane(s.panes, space.id, filesUi, s.ui.focusedPane)));
  useDevServerFollow(space.id, uiKey, worktree);
  const autoFill = !standalone && !phone && (inPanel || filesUi.dock !== false) && !!docked; // the agent is on screen beside the page
  // A pick goes straight into the docked agent's prompt; Design stays on for the next element.
  useEffect(() => {
    if (!autoFill || !ui.pick || !docked) return;
    sendPick(space, docked.id, uiKey);
    patch({ design: true });
  }, [ui.pick, autoFill]); // eslint-disable-line react-hooks/exhaustive-deps
  const nav = (action: "back" | "forward") => (desktop ? void desktop.nav(uiKey, action) : post({ drover: "nav", action }));

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow || !e.data || typeof e.data.drover !== "string") return;
      const cur = getBrowserUi(uiKey);
      if (!cur.proxy || e.origin !== new URL(proxySrc(location, cur.proxy, "/")).origin) return;
      if (e.data.drover === "location") {
        const path = pathFromHref(String(e.data.href ?? ""), cur.proxy.port);
        if (path !== null) patch({ path, address: displayUrl(cur.proxy.target_port, path), ready: true });
      } else if (e.data.drover === "pick") {
        const pick = readPick(e.data.payload);
        if (pick) patch({ pick, design: false });
      } else if (e.data.drover === "design") {
        patch({ design: e.data.on === true });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [uiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ui.ready) return;
    if (desktop) void desktop.design(uiKey, ui.design);
    else post({ drover: "design", on: ui.design });
  }, [ui.design, ui.ready, origin]); // eslint-disable-line react-hooks/exhaustive-deps
  const link = desktop ? ui.page : src;

  const bar = (
    <div className="bw-bar">
      {worktree ? (
        <button className="pb on" title={`This page belongs to the worktree ${worktree}. Click to go back to the space's own page.`}
          onClick={() => setBrowserWorktree(space.id, null)}>{`⎇ ${baseName(worktree)} ✕`}</button>
      ) : null}
      <button className="ibtn" aria-label="Back" title="Back" disabled={desktop ? !ui.canBack : !ui.ready} onClick={() => nav("back")}><Icon name="back" /></button>
      <button className="ibtn" aria-label="Forward" title="Forward" disabled={desktop ? !ui.canForward : !ui.ready} onClick={() => nav("forward")}><Icon name="chevron" /></button>
      <button className="ibtn" aria-label="Reload" title="Reload" disabled={!ui.proxy && !ui.page} onClick={() => reloadPage(uiKey)}><Icon name="restart" /></button>
      <form className="bw-addr" onSubmit={(e) => {
        e.preventDefault();
        if (!ui.address.trim()) return;
        const target = desktop ? desktopOmnibox(ui.address) : ui.address;
        if (!target) return patch({ error: "Enter a search term, a web address or a local port." });
        void openAddress(uiKey, target);
      }}>
        <input autoFocus={standalone && !ui.address} value={ui.address} placeholder={desktop ? "Search Google or type a URL" : "localhost:5173"}
          onFocus={e => e.currentTarget.select()} autoComplete="off" spellCheck={false} aria-label="Address"
          onChange={(e) => patch({ address: e.target.value, error: null })} />
      </form>
      <button className="pb" title="Dev servers: seen in terminals, .claude/launch.json, package.json" onClick={(e) => void openDevServersMenu(e, space, uiKey)}>Dev servers ▾</button>
      <button className={"pb" + (ui.design ? " on" : "")} disabled={!ui.ready}
        title={!ui.ready ? "Waiting for the page" : autoFill ? "Design Mode: click elements, each is added to the agent's prompt (Esc stops)"
          : "Design Mode: click an element to send it to an agent (Esc stops)"}
        onClick={() => patch({ design: !ui.design, pick: null })}>Design</button>
      {link ? <a className="ibtn bw-ext" href={link} target="_blank" rel="noopener noreferrer" title="Open in your browser"><Icon name="external" /></a> : null}
      {ui.proxy || ui.page ? <button className="ibtn" aria-label="Close page" title="Close page" onClick={() => closePage(uiKey)}><Icon name="close" /></button> : null}
    </div>
  );

  const page = (
    <div className="panel grow bw">
      {bar}
      {ui.error ? <div className="errtext bw-err">{ui.error}</div> : null}
      {desktop ? (ui.page ? <DesktopPageFrame tab={uiKey} design={ui.design} /> : <PortChips space={space} uiKey={uiKey} />) : src ? (
        <iframe key={ui.loadKey} ref={frame} className={"bw-frame" + (ui.design ? " design" : "")} src={src} title="Dev server page"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
          onLoad={() => { patch({ ready: false }); post({ drover: "hello" }); }} />
      ) : <PortChips space={space} uiKey={uiKey} />}
      {ui.pick && !autoFill ? <DesignPickBar space={space} uiKey={uiKey} /> : null}
    </div>
  );
  return <div className="vsplit">{standalone || phone || inPanel ? null : <AgentDock space={space} ui={filesUi} />}{page}</div>;
}

export default function BrowserView({ standalone = false }: { standalone?: boolean }) {
  const browserId = useStore(s => s.ui.browserTabId);
  const space = useStore((s) => (s.ui.spaceId ? s.spaceById.get(s.ui.spaceId) : undefined));
  const worktree = useBrowserWorktree((s) => (space ? s.bySpace[space.id] ?? null : null));
  if (!space) return <div className="view meta">Open a space first.</div>;
  if (standalone && browserId) return <BrowserBody key={browserId} standalone space={space} uiKey={browserId} worktree={null} />;
  const uiKey = worktreeBrowserKey(space.id, worktree);
  return <BrowserBody key={uiKey} space={space} uiKey={uiKey} worktree={worktree} />;
}

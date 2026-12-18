// Desktop window only: what goes with a pick besides the element. A thumbnail of the screenshot (click opens the
// file) and checkboxes for the screenshot path, the page's console errors and its failed requests.
import { patchBrowserUi } from "./browser-store";
import type { PickExtras, PickInclude } from "./design-pick-logic";
import { desktopBrowser } from "./desktop-bridge";

export function PickExtrasRow({ space, extras, include }: { space: string; extras: PickExtras; include: PickInclude }) {
  const toggle = (k: keyof PickInclude) => patchBrowserUi(space, { include: { ...include, [k]: !include[k] } });
  const shot = extras.screenshot;
  const open = desktopBrowser()?.openShot;
  const box = (k: keyof PickInclude, label: string, title: string, enabled: boolean) => (
    <label className={"bw-inc" + (enabled ? "" : " off")} title={title}>
      <input type="checkbox" checked={enabled && include[k]} disabled={!enabled} onChange={() => toggle(k)} /> {label}
    </label>
  );
  return (
    <div className="row bw-extras">
      {extras.thumb && shot ? (
        <button className="bw-thumb" title={`Open ${shot}`} onClick={() => void open?.(shot)}>
          <img src={extras.thumb} alt="Screenshot of the picked element" />
        </button>
      ) : null}
      {box("shot", "Screenshot", shot ?? "No screenshot", !!shot)}
      {box("console", `Console (${extras.console.length})`, extras.console.join("\n") || "No console errors or warnings", extras.console.length > 0)}
      {box("network", `Failed requests (${extras.network.length})`, extras.network.join("\n") || "No failed requests", extras.network.length > 0)}
      {extras.note ? <span className="meta" title={extras.note}>{extras.note}</span> : null}
    </div>
  );
}

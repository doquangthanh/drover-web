import { createRoot } from "react-dom/client";
import { installActions } from "./actions/build-actions";
import { App } from "./app";
import { startCore } from "./core/event-router";
import { installGlobalKeys } from "./core/keys";
import { conn } from "./core/connection";
import { isStandalone, registerServiceWorker, showTokenForm } from "./pwa/pwa-setup";
import { installHashRoutes } from "./shell/hash-routes";
import "./core/theme";
import "./styles";

// Each feature area registers itself (views, overlays, terminals) from its own register.ts.
import.meta.glob("./**/register.ts", { eager: true });

// App portals into the static shell elements of index.html; this host node only anchors the React root.
const host = document.createElement("div");
document.body.appendChild(host);

installActions();
createRoot(host).render(<App />);

// `#files`, `#browser?..`, `#pane?id=..`, ...: links from the desktop windows (at start and on every hash change).
installHashRoutes();

installGlobalKeys();
registerServiceWorker();
if (!conn.token && isStandalone()) showTokenForm(); // installed app opened without a token
else startCore();

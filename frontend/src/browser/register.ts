import { createElement, lazy, Suspense } from "react";
import { registerView } from "../views/view-registry";

const BrowserView = lazy(() => import("./browser-view"));
registerView("browser-tab", () => createElement(Suspense, { fallback: null }, createElement(BrowserView, { standalone: true })));

registerView("browser", () => createElement(Suspense, { fallback: createElement("div", { className: "view meta" }, "Loading browser…") }, createElement(BrowserView)));

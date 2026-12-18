// Installed app (PWA): service worker for a faster start, and a one-time token form when the app opens without one.
import { PWA_TOKEN_KEY, shouldRegisterSw, tokenFromInput } from "./pwa-logic";

export const isStandalone = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;

export function storedPwaToken(): string | null {
  try { return localStorage.getItem(PWA_TOKEN_KEY); } catch { return null; }
}

export function registerServiceWorker(): void {
  if (!shouldRegisterSw({ hasSw: "serviceWorker" in navigator, secure: window.isSecureContext, desktop: !!window.droverDesktop })) return;
  navigator.serviceWorker.register("/ui/sw.js", { scope: "/ui/" }).catch(() => { /* the app works without it */ });
}

/** The installed app opened with no token: ask once, remember it on this device, reload. */
export function showTokenForm(): void {
  const root = document.getElementById("overlay-root") ?? document.body;
  const form = document.createElement("form");
  form.className = "pwa-token-form";
  form.innerHTML = `<h2>Connect to Drover</h2>
<p>Paste the token or the full link from <code>dr server url</code> on your computer.</p>
<input name="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-label="Token or link">
<button type="submit">Connect</button>`;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const token = tokenFromInput(String(new FormData(form).get("token") ?? ""));
    if (!token) return;
    try { localStorage.setItem(PWA_TOKEN_KEY, token); } catch { /* storage blocked: the form shows again next time */ }
    location.replace(`/ui/?token=${encodeURIComponent(token)}`);
  });
  root.appendChild(form);
  form.querySelector("input")?.focus();
}

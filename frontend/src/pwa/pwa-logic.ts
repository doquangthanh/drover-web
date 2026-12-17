// Installed app (PWA) on a phone: the start URL has no token, so the app keeps the one the user typed once.

export const PWA_TOKEN_KEY = "drover-pwa-token";

/** Token to use: the URL's, else this tab's, else (installed app only) the remembered one. */
export function pickToken(t: { url: string | null; session: string | null; stored: string | null; standalone: boolean }): string {
  return t.url || t.session || (t.standalone ? t.stored : null) || "";
}

/** A pasted token or a whole `http://host:port/?token=…` link → the token. */
export function tokenFromInput(text: string): string {
  const s = text.trim();
  const m = /[?&]token=([^&#\s]+)/.exec(s);
  return m ? decodeURIComponent(m[1]) : s;
}

/** Register the service worker only where it helps: a secure context, not the desktop window. */
export function shouldRegisterSw(env: { hasSw: boolean; secure: boolean; desktop: boolean }): boolean {
  return env.hasSw && env.secure && !env.desktop;
}

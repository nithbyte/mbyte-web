/**
 * Deep-link parameters that survive navigation.
 *
 * The query of a newly opened route can be lost on the way (the shell's hop to
 * the tenant subdomain, or a page mounting twice while the session is checked),
 * so pages read their deep-link parameters through here. We keep them two ways:
 *  - the URL as it was when the app first loaded (hard loads, bookmarks, links
 *    from notifications), captured when this module is evaluated;
 *  - a short-lived sessionStorage hand-off written when an in-app link is clicked.
 * Each is used once.
 */
const KEY = "mbyte:deep-link";
const TTL_MS = 30_000;

const initialUrl: { path: string; search: string } | null =
  typeof window !== "undefined" ? { path: window.location.pathname, search: window.location.search } : null;
let initialConsumed = false;
// Pages can mount twice while the dashboard shell checks the session, so the
// same answer is returned to repeat calls for a few seconds.
let recent: { path: string; search: string; at: number } | null = null;
const REPEAT_MS = 5_000;

/** Call from an in-app link's onClick, before navigating. */
export function handOffDeepLink(href: string) {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(href, window.location.origin);
    window.sessionStorage.setItem(KEY, JSON.stringify({ path: url.pathname, search: url.search, at: Date.now() }));
  } catch {
    /* storage unavailable: the URL itself is the fallback */
  }
}

/** Returns the deep-link parameters meant for `pathname`, once. */
export function consumeDeepLink(pathname: string): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  if (recent && recent.path === pathname && Date.now() - recent.at < REPEAT_MS) return new URLSearchParams(recent.search);
  const found = findDeepLink(pathname);
  if (found) recent = { path: pathname, search: found, at: Date.now() };
  return new URLSearchParams(found || "");
}

function findDeepLink(pathname: string): string | null {
  if (window.location.search && window.location.pathname === pathname) {
    initialConsumed = true;
    return window.location.search;
  }
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as { path: string; search: string; at: number };
      if (v.path === pathname && Date.now() - v.at < TTL_MS) {
        window.sessionStorage.removeItem(KEY);
        return v.search;
      }
    }
  } catch {
    /* ignore */
  }
  if (!initialConsumed && initialUrl && initialUrl.path === pathname && initialUrl.search) {
    initialConsumed = true;
    return initialUrl.search;
  }
  return null;
}

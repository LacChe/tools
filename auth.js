import { createClient } from "./shared/vendor/supabase.js";
import "./shared/sw-register.js";
import { clearKeys } from "./shared/cycle-keys.js";
import { clearCache } from "./shared/cache.js?v=3";
import { unsent, clearOutboxes } from "./shared/outbox.js?v=1";
import { createI18n } from "./shared/i18n.js";
import { isNetworkError, savedSession, sessionToUse } from "./shared/session-rules.js";

// Publishable key: safe to ship. Access is enforced by row-level security.
const SUPABASE_URL = "https://ystddrpqrtduvfwsdvft.supabase.co";
const SUPABASE_KEY = "sb_publishable_Gg3S18BZDVZzGD1lU3F0Gw_rjTI3Qw0";

// Resolved against this file, so it works from any page depth under /tools/.
const LOGIN_URL = new URL("login.html", import.meta.url).href;
const HOME_URL = new URL("index.html", import.meta.url).href;

const goLogin = () => {
  if (location.href.split(/[?#]/)[0] !== LOGIN_URL) location.replace(LOGIN_URL);
};

// Every database request goes through here. If the server rejects the sign-in token (401: expired, or the device
// clock is off so the browser did not notice), refresh it once and retry. If it cannot be refreshed, go to login.
// Pages and tools need no code of their own for this.
async function fetchWithRefresh(input, init) {
  const res = await fetch(input, init);
  const url = String(input?.url ?? input);
  if (res.status !== 401 || !url.startsWith(`${SUPABASE_URL}/rest/v1/`)) return res;
  const { data, error } = await sb.auth.refreshSession();
  if (error || !data.session) {
    if (!isNetworkError(error)) goLogin();
    return res;
  }
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return fetch(input, { ...init, headers });
}

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: fetchWithRefresh } });

// Signed out here, in another tab, or because the refresh token is no longer valid: back to login.
sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") { clearCache(localStorage); goLogin(); } });

// Offline, the library retries an expired token for about 30 seconds before it answers. Pages do not wait for that.
const SESSION_WAIT_MS = 3000;
const savedText = () => localStorage.getItem(sb.auth.storageKey);

export async function requireAuth() {
  const result = navigator.onLine
    ? await Promise.race([sb.auth.getSession(), new Promise((done) => setTimeout(done, SESSION_WAIT_MS, null))])
    : null;
  // Without an answer the page carries on with the saved sign-in. If the server later refuses it, SIGNED_OUT fires.
  const session = sessionToUse(result, savedText());
  if (!session) {
    goLogin();
    return new Promise(() => {}); // never resolves; page is navigating away
  }
  return session;
}

export async function signOut() {
  // From the saved sign-in, so the warning about unsent changes also works offline.
  const session = savedSession(savedText());
  const waiting = session ? unsent(localStorage, session.user.id) : 0;
  const { t } = createI18n({ strings: {
    en: { lose: "{n} changes are not saved yet. Sign out and lose them?" },
    zh: { lose: "有 {n} 项更改尚未保存。退出登录并丢弃？" },
  } });
  if (waiting && !confirm(t("lose", { n: waiting }))) return;
  clearOutboxes(localStorage);
  // The login page clears these too, which covers automatic sign-outs.
  await clearKeys();
  clearCache(localStorage);
  // "local" ends only this device's session. The default would end every device's, so signing out in one browser
  // broke the others ("Not signed in").
  const { error } = await sb.auth.signOut({ scope: "local" });
  // If the server could not be reached, the library keeps the saved sign-in and the login page would send you
  // straight back in. Drop it here instead.
  if (error) localStorage.removeItem(sb.auth.storageKey);
  goLogin();
}

export { HOME_URL };

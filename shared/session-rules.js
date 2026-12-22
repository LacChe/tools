// Which sign-in a page may continue with. No page, DOM or network code here, so Node can test it.

// Offline or server unreachable: not a reason to sign out.
export const isNetworkError = (error) => error?.name === "AuthRetryableFetchError";

// The sign-in the Supabase library has saved on this device, from its stored text. null if it cannot be used.
export function savedSession(text) {
  try {
    const session = JSON.parse(text);
    return session?.user?.id && session.refresh_token ? session : null;
  } catch { return null; }
}

// result is getSession()'s answer, or null if it was not waited for. null means: go to login.
export function sessionToUse(result, text) {
  if (result?.data.session) return result.data.session;
  return !result || isNetworkError(result.error) ? savedSession(text) : null;
}

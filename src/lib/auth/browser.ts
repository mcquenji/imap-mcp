export function signInPath(returnTo: string): string {
  return `/sign-in?${new URLSearchParams({ callbackUrl: returnTo })}`;
}

export function localReturnPath(callbackUrl: string | undefined): string {
  if (!callbackUrl?.startsWith("/")) return "/accounts";

  const origin = "https://app.example";
  try {
    const url = new URL(callbackUrl, origin);
    const protectedPage = /^\/(accounts|calendars|connect)(?:\/|$)/.test(url.pathname);
    if (url.origin === origin && (protectedPage || url.pathname === "/api/oauth/authorize")) {
      return url.pathname + url.search;
    }
  } catch {
    // Invalid URLs fall back to the accounts page.
  }

  return "/accounts";
}

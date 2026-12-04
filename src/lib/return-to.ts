/**
 * Returns a safe destination after sign-in. Only allows local, non-external
 * paths (prevents open-redirect). Unknown params fall back to /home.
 */
export function safeReturnTo(raw: string | null): string {
  if (
    !raw ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("://") ||
    raw.includes("\\") ||
    raw.startsWith("/api")
  ) {
    return "/home";
  }
  return raw;
}

/** The email-code screen for an account that has not verified yet. */
export function verifyEmailUrl(email: string, returnTo?: string): string {
  const params = new URLSearchParams({ email: email.trim().toLowerCase() });
  if (returnTo && returnTo !== "/home") params.set("returnTo", returnTo);
  return `/verify-email?${params}`;
}

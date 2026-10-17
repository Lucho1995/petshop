/**
 * Validate a post-login `?redirect=` target. Only same-site paths are allowed,
 * so the parameter can't be abused to send users to another site.
 */
export function safeRedirect(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

/** "/login?redirect=<current path>" */
export const loginUrlFor = (path: string) => `/login?redirect=${encodeURIComponent(path)}`;

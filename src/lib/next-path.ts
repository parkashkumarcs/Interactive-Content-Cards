/**
 * Where to send someone after sign-in. Only paths on this site are allowed,
 * so a crafted link cannot bounce a visitor to another website.
 */
export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  // Must be a single-slash absolute path: rejects "//evil.com", "/\evil.com" and "https://…".
  if (!/^\/(?![/\\])[^\s]*$/.test(value)) return fallback;
  return value;
}

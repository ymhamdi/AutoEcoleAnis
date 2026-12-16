import "server-only";

// In-memory fixed-window limiter for login attempts. Good enough for a single
// server process; use a shared store (e.g. Redis) when running several instances.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

const failures = new Map<string, { count: number; windowStart: number }>();

export function isLoginBlocked(key: string) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() - entry.windowStart > WINDOW_MS) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordLoginFailure(key: string) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || now - entry.windowStart > WINDOW_MS) failures.set(key, { count: 1, windowStart: now });
  else entry.count += 1;
}

export function clearLoginFailures(key: string) {
  failures.delete(key);
}

/** Lifts the limit for one e-mail on every device (keys are "ip|email"), once it has a new password. */
export function clearLoginFailuresFor(email: string) {
  for (const key of failures.keys()) {
    if (key.endsWith(`|${email}`)) failures.delete(key);
  }
}

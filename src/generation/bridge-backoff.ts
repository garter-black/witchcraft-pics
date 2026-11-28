export const DEFAULT_MAX_BACKOFF_MS = 300_000;

export type BridgeDelayOptions = {
  baseMs: number;
  consecutive429?: number;
  retryAfterMs?: number;
  maxMs?: number;
};

/**
 * Returns true when an error, HTTP status code, or response body indicates
 * HTTP 429 rate-limiting or Cloudflare Error 1027 Worker plan limit throttling.
 */
export function isRateLimitedError(errOrStatus: unknown, bodyText = ""): boolean {
  const status =
    typeof errOrStatus === "number"
      ? errOrStatus
      : typeof (errOrStatus as { status?: unknown })?.status === "number"
        ? (errOrStatus as { status: number }).status
        : null;
  if (status === 429) return true;
  const msg = `${(errOrStatus as { message?: string })?.message ?? errOrStatus ?? ""} ${bodyText}`;
  return (
    /\b429\b/.test(msg) ||
    /Error\s*1027/i.test(msg) ||
    /temporarily rate limited/i.test(msg) ||
    /owner has reached their plan limits/i.test(msg) ||
    /Too Many Requests/i.test(msg)
  );
}

/**
 * Parses an HTTP `Retry-After` header value (delta-seconds or HTTP-date)
 * into a non-negative delay in milliseconds.
 */
export function parseRetryAfterMs(headerValue: unknown, nowMs = Date.now()): number {
  if (headerValue === null || headerValue === undefined) return 0;
  const raw = String(headerValue).trim();
  if (!raw) return 0;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.round(secs * 1000);
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - nowMs);
  }
  return 0;
}

/**
 * Computes the next bridge poll/heartbeat delay in milliseconds.
 * When `consecutive429 === 0`, returns `baseMs`.
 * On consecutive rate-limit responses, scales `baseMs * 2^consecutive429`
 * capped at `maxMs` (`300_000` ms = 5 minutes by default), honouring
 * `retryAfterMs` if larger (up to `maxMs`).
 */
export function nextBridgeDelayMs({
  baseMs,
  consecutive429 = 0,
  retryAfterMs = 0,
  maxMs = DEFAULT_MAX_BACKOFF_MS,
}: BridgeDelayOptions): number {
  const safeBase = Math.max(250, Number(baseMs) || 4000);
  const cap = Math.max(safeBase, Number(maxMs) || DEFAULT_MAX_BACKOFF_MS);
  const count = Math.max(0, Math.floor(Number(consecutive429) || 0));
  if (count === 0) return safeBase;
  const exp = Math.min(count, 10);
  const computed = safeBase * 2 ** exp;
  const FloorWithRetry = Math.max(computed, Number(retryAfterMs) || 0);
  return Math.min(cap, FloorWithRetry);
}

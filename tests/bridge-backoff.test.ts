import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_MAX_BACKOFF_MS,
  isRateLimitedError,
  nextBridgeDelayMs,
  parseRetryAfterMs,
} from "../src/generation/bridge-backoff";

test("Bridge 429 backoff — detects HTTP 429 status codes and Cloudflare Error 1027 quota messages", () => {
  assert.equal(isRateLimitedError(429), true);
  assert.equal(isRateLimitedError({ status: 429, message: "claim -> 429" }), true);
  assert.equal(
    isRateLimitedError(
      new Error("claim -> 503: Error 1027 — This website has been temporarily rate limited"),
    ),
    true,
  );
  assert.equal(
    isRateLimitedError(
      500,
      "You cannot access this site because the owner has reached their plan limits",
    ),
    true,
  );
  assert.equal(isRateLimitedError(200), false);
  assert.equal(isRateLimitedError(new Error("claim -> 500: internal error")), false);
});

test("Bridge 429 backoff — parses Retry-After seconds and HTTP-date headers and scales delays exponentially", () => {
  assert.equal(parseRetryAfterMs(null), 0);
  assert.equal(parseRetryAfterMs(""), 0);
  assert.equal(parseRetryAfterMs("45"), 45_000);
  const now = Date.parse("2026-11-03T22:00:00Z");
  assert.equal(parseRetryAfterMs("Tue, 03 Nov 2026 22:02:00 GMT", now), 120_000);
  assert.equal(parseRetryAfterMs("Tue, 03 Nov 2026 21:59:00 GMT", now), 0);

  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 0 }), 4000);
  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 1 }), 8000);
  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 2 }), 16_000);
  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 3 }), 32_000);
  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 6 }), 256_000);
  assert.equal(nextBridgeDelayMs({ baseMs: 4000, consecutive429: 7 }), DEFAULT_MAX_BACKOFF_MS);
  assert.equal(
    nextBridgeDelayMs({ baseMs: 4000, consecutive429: 1, retryAfterMs: 90_000 }),
    90_000,
  );
  assert.equal(
    nextBridgeDelayMs({ baseMs: 15_000, consecutive429: 5, maxMs: 180_000 }),
    180_000,
  );

  // If the local PC bridge runtime sibling exists relative to the estate workspace, verify wiring parity.
  const bridgeAgentPath = path.resolve(
    process.cwd(),
    "../../Projects/witchcraft-studio/bridge/agent.mjs",
  );
  if (fs.existsSync(bridgeAgentPath)) {
    const src = fs.readFileSync(bridgeAgentPath, "utf8");
    assert.ok(src.includes("from './backoff.mjs'"));
    assert.ok(src.includes("err.status = response.status"));
    assert.ok(src.includes("heartbeat429s"));
    assert.ok(src.includes("claim429s"));
    assert.ok(src.includes("nextBridgeDelayMs"));
  }
});

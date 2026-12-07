import test from "node:test";
import assert from "node:assert/strict";
import { retryDelayMs, isOutboxClaimable } from "../events/outboxPolicy.js";

test("retry delay grows exponentially and is capped", () => {
  assert.equal(retryDelayMs(1), 2_000);
  assert.equal(retryDelayMs(2), 4_000);
  assert.equal(retryDelayMs(8), 256_000);
  assert.equal(retryDelayMs(20), 256_000);
});

test("only due, unlocked outbox events can be claimed", () => {
  const now = new Date("2026-12-07T12:00:00.000Z");
  const base = { status: "pending", nextAttemptAt: new Date("2026-12-07T11:59:00.000Z"), lockedUntil: null };
  assert.equal(isOutboxClaimable(base, now), true);
  assert.equal(isOutboxClaimable({ ...base, nextAttemptAt: new Date("2026-12-07T12:01:00.000Z") }, now), false);
  assert.equal(isOutboxClaimable({ ...base, lockedUntil: new Date("2026-12-07T12:01:00.000Z") }, now), false);
  assert.equal(isOutboxClaimable({ ...base, lockedUntil: new Date("2026-12-07T11:59:00.000Z") }, now), true);
  assert.equal(isOutboxClaimable({ ...base, status: "published" }, now), false);
});

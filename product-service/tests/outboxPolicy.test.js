import test from "node:test";
import assert from "node:assert/strict";
import { retryDelayMs } from "../events/outboxPolicy.js";

test("Product Service outbox retries exponentially with a bounded delay", () => {
  assert.equal(retryDelayMs(1), 2_000);
  assert.equal(retryDelayMs(2), 4_000);
  assert.equal(retryDelayMs(8), 256_000);
  assert.equal(retryDelayMs(20), 256_000);
});

import test from "node:test";
import assert from "node:assert/strict";
import { CircuitBreaker } from "../circuitBreaker.js";

test("opens after threshold and allows a probe after cooldown", () => {
  let now = 1000;
  const breaker = new CircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 5000, now: () => now });
  assert.equal(breaker.canRoute(), true);
  breaker.recordFailure();
  breaker.recordFailure();
  assert.equal(breaker.canRoute(), true);
  breaker.recordFailure();
  assert.equal(breaker.canRoute(), false);
  assert.equal(breaker.getState().state, "open");
  now += 5000;
  assert.equal(breaker.canRoute(), true);
  assert.equal(breaker.getState().state, "half-open");
  breaker.recordSuccess();
  assert.equal(breaker.getState().state, "closed");
  assert.equal(breaker.canRoute(), true);
});

test("success resets the consecutive failure count", () => {
  const breaker = new CircuitBreaker();
  breaker.recordFailure();
  breaker.recordFailure();
  breaker.recordSuccess();
  assert.equal(breaker.getState().failures, 0);
});

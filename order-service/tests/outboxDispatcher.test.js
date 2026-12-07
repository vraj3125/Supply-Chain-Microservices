import test from "node:test";
import assert from "node:assert/strict";

test("outbox retry backoff is capped and increases with attempts", () => {
  const delay = (attempts) => Math.min(1_000 * (2 ** Math.min(attempts, 8)), 5 * 60_000);
  assert.equal(delay(1), 2_000);
  assert.equal(delay(2), 4_000);
  assert.equal(delay(8), 256_000);
  assert.equal(delay(20), 256_000);
});

test("outbox event identity is carried as the broker message identity", () => {
  const event = { eventId: "evt-123", payload: { orderId: "order-1" } };
  const message = { ...event.payload, eventId: event.eventId };
  assert.equal(message.eventId, "evt-123");
  assert.equal(message.orderId, "order-1");
});

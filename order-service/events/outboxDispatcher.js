import { OutboxEvent } from "../models/OutboxEvent.js";
import { publishEvent } from "./publisher.js";

const BATCH_SIZE = 25;
const LOCK_MS = 30_000;
const POLL_MS = 1_000;
const MAX_BACKOFF_MS = 5 * 60_000;

let stopped = true;
let timer;

const claimBatch = async () => {
  const now = new Date();
  const claimed = [];
  for (let i = 0; i < BATCH_SIZE; i += 1) {
    const event = await OutboxEvent.findOneAndUpdate(
      {
        status: { $in: ["pending", "processing"] },
        nextAttemptAt: { $lte: now },
        $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }]
      },
      { $set: { status: "processing", lockedUntil: new Date(now.getTime() + LOCK_MS) } },
      { new: true, sort: { createdAt: 1 } }
    ).lean();
    if (!event) break;
    claimed.push(event);
  }
  return claimed;
};

const deliver = async (event) => {
  try {
    await publishEvent(event.eventType, { ...event.payload, eventId: event.eventId });
    await OutboxEvent.updateOne(
      { _id: event._id, status: "processing" },
      { $set: { status: "published", publishedAt: new Date(), lockedUntil: null, lastError: null } }
    );
  } catch (error) {
    const attempts = (event.attempts || 0) + 1;
    const delay = Math.min(1_000 * (2 ** Math.min(attempts, 8)), MAX_BACKOFF_MS);
    await OutboxEvent.updateOne(
      { _id: event._id, status: "processing" },
      {
        $set: {
          status: "pending",
          attempts,
          nextAttemptAt: new Date(Date.now() + delay),
          lockedUntil: null,
          lastError: String(error?.message || error).slice(0, 1000)
        }
      }
    );
    console.error(`Outbox delivery failed [${event.eventId}], retry ${attempts} scheduled:`, error);
  }
};

const poll = async () => {
  if (stopped) return;
  try {
    const events = await claimBatch();
    for (const event of events) {
      if (stopped) break;
      await deliver(event);
    }
  } catch (error) {
    console.error("Outbox polling failed:", error);
  } finally {
    if (!stopped) timer = setTimeout(poll, POLL_MS);
  }
};

export const startOutboxDispatcher = () => {
  if (!stopped) return;
  stopped = false;
  void poll();
};

export const stopOutboxDispatcher = () => {
  stopped = true;
  if (timer) clearTimeout(timer);
};

import mongoose from "mongoose";

const outboxEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  aggregateType: { type: String, required: true },
  aggregateId: { type: mongoose.Schema.Types.ObjectId, required: true },
  eventType: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  status: { type: String, enum: ["pending", "processing", "published"], default: "pending", index: true },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now, index: true },
  lockedUntil: { type: Date, default: null },
  lastError: { type: String, default: null },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });

outboxEventSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });
outboxEventSchema.index({ status: 1, lockedUntil: 1 });

export const OutboxEvent = mongoose.model("ProductOutboxEvent", outboxEventSchema);

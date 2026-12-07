import { User } from "../models/User.js";

// Let failures propagate to the RabbitMQ consumer. It will route the
// unprocessed delivery to the service dead-letter queue instead of acking it.
export const handleOrderCreated = async (event) => {
  if (!event?.userId || !event?.orderId) {
    throw new Error("orders.created requires userId and orderId");
  }

  const result = await User.findByIdAndUpdate(
    event.userId,
    { $addToSet: { orders: event.orderId } },
    { runValidators: true }
  );

  if (!result) throw new Error(`User not found: ${event.userId}`);
};

export const handleOrderDeleted = async (event) => {
  if (!event?.userId || !event?.orderId) {
    throw new Error("orders.deleted requires userId and orderId");
  }

  const result = await User.findByIdAndUpdate(
    event.userId,
    { $pull: { orders: event.orderId } },
    { runValidators: true }
  );

  if (!result) throw new Error(`User not found: ${event.userId}`);
};

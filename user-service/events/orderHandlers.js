import { User } from "../models/User.js";

export const handleOrderCreated = async (event) => {
  try {
    await User.findByIdAndUpdate(
      event.userId,
      { $addToSet: { orders: event.orderId } }
    );

    console.log("✔ USER UPDATED WITH NEW ORDER");
  } catch (err) {
    console.error("❌ Failed to update user with order:", err.message);
  }
};

export const handleOrderDeleted = async (event) => {
  try {
    console.log(event.userId)
    await User.findByIdAndUpdate(event.userId, {
      $pull: { orders: event.orderId }
    });

    console.log("✔ Removed order from user");
  } catch (err) {
    console.error("❌ Failed to remove order:", err);
  }
};

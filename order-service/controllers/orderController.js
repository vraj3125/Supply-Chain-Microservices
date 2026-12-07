import { randomUUID } from "node:crypto";
import uniqid from "uniqid";
import mongoose from "mongoose";
import { Order } from "../models/Order.js";
import { OutboxEvent } from "../models/OutboxEvent.js";
import axios from "axios";
import { EVENT_TYPES } from "../events/eventTypes.js";

const makeOutboxRecord = ({ aggregateId, eventType, payload }) => ({
  eventId: randomUUID(),
  aggregateType: "Order",
  aggregateId,
  eventType,
  payload
});

// GraphQL Used Version
export const createOrderController = async (input, user) => {
  const { delivery, supplierId, orderlist, subtotal, totalprice, deliveryStatus, status, idempotencyKey } = input;

  if (!Array.isArray(orderlist) || orderlist.length === 0) {
    throw new Error("An order must contain at least one item");
  }
  let userProfile;
  try {
    const response = await axios.get(`${process.env.BASE_URL}/user/profile`, {
      headers: { Authorization: `Bearer ${user.token}` },
      timeout: 5000
    });
    userProfile = response.data.user;
    if (!userProfile?._id) throw new Error("Invalid user profile response");
  } catch {
    throw new Error("User validation failed");
  }

  if (idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey });
    if (existing) {
      if (String(existing.customer.customerId) !== String(userProfile._id)) {
        throw new Error("Idempotency key already belongs to another customer");
      }
      return existing;
    }
  }

  for (const item of orderlist) {
    if (!item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0 ||
        !Number.isFinite(item.price) || item.price < 0 || !item.supplierId) {
      throw new Error("Order items require product, supplier, positive quantity and valid price");
    }
    try {
      const supplier = await axios.get(
        `${process.env.BASE_URL}/supplier/validate/${item.supplierId}`,
        { timeout: 5000 }
      );
      if (!supplier.data.valid) throw new Error("Supplier not found");
    } catch {
      throw new Error(`Supplier validation failed for ID ${item.supplierId}`);
    }
  }

  const calculatedSubtotal = orderlist.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const calculatedTotal = calculatedSubtotal + Number(delivery.deliveryfee || 0);
  // Client totals are ignored; totals are recalculated from the accepted item values.
  const orderData = {
    orderId: uniqid(),
    ...(idempotencyKey ? { idempotencyKey } : {}),
    customer: {
      customerName: userProfile.username,
      customerId: userProfile._id,
      customerEmail: userProfile.email,
      customerPhoneNumber: userProfile.phonenumber
    },
    delivery: { ...delivery, supplierId },
    items: orderlist,
    subtotal: calculatedSubtotal,
    totalprice: calculatedTotal,
    status: status || "pending",
    deliveryStatus: deliveryStatus || "pending"
  };

  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const created = await Order.create([orderData], { session });
      order = created[0];
      const event = makeOutboxRecord({
        aggregateId: order._id,
        eventType: EVENT_TYPES.ORDER_CREATED,
        payload: {
          orderId: order._id,
          userId: userProfile._id,
          supplierId,
          items: orderlist,
          totalprice: order.totalprice,
          createdAt: order.createdAt
        }
      });
      await OutboxEvent.create([event], { session });
    });
  } catch (error) {
    if (error?.code === 11000 && idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey });
      if (existing && String(existing.customer.customerId) === String(userProfile._id)) return existing;
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return order;
};

export const updateOrderController = async (id, input) => {
  const order = await Order.findById(id);
  if (!order) throw new Error("Order not found");

  if (input.status) order.status = input.status;
  if (input.deliveryStatus) order.deliveryStatus = input.deliveryStatus;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await order.save({ session });
      await OutboxEvent.create([makeOutboxRecord({
        aggregateId: order._id,
        eventType: EVENT_TYPES.ORDER_UPDATED,
        payload: {
          orderId: order._id,
          userId: order.customer.customerId,
          status: order.status,
          deliveryStatus: order.deliveryStatus
        }
      })], { session });
    });
  } finally {
    await session.endSession();
  }
  return order;
};

export const deleteOrderController = async (id, userId, user) => {
  const session = await mongoose.startSession();
  let deletedOrder;
  try {
    await session.withTransaction(async () => {
      deletedOrder = await Order.findByIdAndDelete(id, { session });
      if (!deletedOrder) throw new Error("Order not found");
      await OutboxEvent.create([makeOutboxRecord({
        aggregateId: deletedOrder._id,
        eventType: EVENT_TYPES.ORDER_DELETED,
        payload: {
          orderId: deletedOrder._id,
          userId: deletedOrder.customer.customerId,
          supplierIds: [...new Set(deletedOrder.items.map(item => String(item.supplierId)))],
          productIds: deletedOrder.items.map(item => item.productId)
        }
      })], { session });
    });
  } finally {
    await session.endSession();
  }
  return true;
};

import { randomUUID } from "node:crypto";
import uniqid from "uniqid";
import mongoose from "mongoose";
import { Order } from "../models/Order.js";
import { OutboxEvent } from "../models/OutboxEvent.js";
import axios from "axios";
import { EVENT_TYPES } from "../events/eventTypes.js";

const productServiceUrl = process.env.PRODUCT_SERVICE_URL || "http://product-service-1:3003";
const reservationHeaders = () => {
  if (!process.env.INTERNAL_SERVICE_TOKEN) {
    throw new Error("INTERNAL_SERVICE_TOKEN is required for inventory operations");
  }
  return { "x-internal-service-token": process.env.INTERNAL_SERVICE_TOKEN };
};

const releaseReservations = async (reservationIds) => {
  const failures = [];
  for (const reservationId of reservationIds) {
    try {
      await axios.post(`${productServiceUrl}/internal/reservations/release`, { reservationId }, {
        headers: reservationHeaders(), timeout: 5000
      });
    } catch (error) {
      if (error.response?.status !== 404) {
        failures.push({ reservationId, reason: error.message });
      }
    }
  }
  if (failures.length) console.error("Inventory compensation requires reconciliation:", failures);
  return failures;
};

const makeOutboxRecord = ({ aggregateId, eventType, payload }) => ({
  eventId: randomUUID(),
  aggregateType: "Order",
  aggregateId,
  eventType,
  payload
});

export const createOrderController = async (input, user) => {
  const { delivery, supplierId, orderlist, deliveryStatus, status, idempotencyKey } = input;
  if (!Array.isArray(orderlist) || orderlist.length === 0) {
    throw new Error("An order must contain at least one item");
  }
  if (!delivery || !String(delivery.address || "").trim() ||
      !Number.isFinite(delivery.distance) || delivery.distance < 0 ||
      !Number.isFinite(delivery.deliveryfee) || delivery.deliveryfee < 0) {
    throw new Error("Delivery address, non-negative distance, and delivery fee are required");
  }
  const userProfile = user;
  if (!userProfile?._id) throw new Error("Authenticated customer profile is missing");

  const orderKey = idempotencyKey || randomUUID();
  const existing = await Order.findOne({ idempotencyKey: orderKey });
  if (existing) {
    if (String(existing.customer.customerId) !== String(userProfile._id)) {
      throw new Error("Idempotency key already belongs to another customer");
    }
    return existing;
  }

  const reservations = [];
  const reservedItems = [];
  const internalHeaders = reservationHeaders();
  try {
    for (let index = 0; index < orderlist.length; index += 1) {
      const item = orderlist[index];
      if (!item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0 || !item.supplierId) {
        throw new Error("Order items require product, supplier and positive quantity");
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

      const reservationId = `${orderKey}:${index}`;
      reservations.push(reservationId);
      const response = await axios.post(
        `${productServiceUrl}/internal/reservations/reserve`,
        {
          reservationId,
          orderKey,
          productId: item.productId,
          supplierId: item.supplierId,
          quantity: item.quantity
        },
        { headers: internalHeaders, timeout: 8000 }
      );
      const reserved = response.data?.reservation;
      if (!reserved?.reservationId || !Number.isFinite(reserved.price)) {
        throw new Error("Product Service returned an invalid reservation response");
      }
      reservedItems.push({
        ...item,
        reservationId,
        name: reserved.name,
        price: reserved.price,
        supplierId: reserved.supplierId
      });
    }
  } catch (error) {
    await releaseReservations(reservations);
    throw error;
  }

  const calculatedSubtotal = reservedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const calculatedTotal = calculatedSubtotal + Number(delivery.deliveryfee || 0);
  const orderData = {
    orderId: uniqid(),
    idempotencyKey: orderKey,
    customer: {
      customerName: userProfile.username,
      customerId: userProfile._id,
      customerEmail: userProfile.email,
      customerPhoneNumber: userProfile.phonenumber
    },
    delivery: { ...delivery, supplierId },
    items: reservedItems,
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
      await OutboxEvent.create([makeOutboxRecord({
        aggregateId: order._id,
        eventType: EVENT_TYPES.ORDER_CREATED,
        payload: {
          orderId: order._id,
          userId: userProfile._id,
          supplierId,
          supplierIds: [...new Set(reservedItems.map(item => String(item.supplierId)))],
          items: reservedItems,
          reservations,
          totalprice: order.totalprice,
          createdAt: order.createdAt
        }
      })], { session });
    });
  } catch (error) {
    // A concurrent request with the same idempotency key may own these exact
    // reservations. Never release them on a duplicate-key race.
    if (error?.code === 11000) {
      const duplicateOrder = await Order.findOne({ idempotencyKey: orderKey }).catch(() => null);
      if (duplicateOrder && String(duplicateOrder.customer.customerId) === String(userProfile._id)) {
        return duplicateOrder;
      }
      console.error("Concurrent idempotent order creation detected; reservation retained for the winning request.");
      throw error;
    }
    // A commit acknowledgement can be lost after MongoDB committed. Check the
    // idempotency record before compensating inventory to avoid overselling.
    let committed;
    try {
      committed = await Order.findOne({ idempotencyKey: orderKey });
    } catch (lookupError) {
      console.error("Order transaction outcome is unknown; keeping inventory reserved for reconciliation:", lookupError);
      throw new Error("Order persistence outcome is unknown. Inventory was retained to prevent overselling.");
    }
    if (committed && String(committed.customer.customerId) === String(userProfile._id)) return committed;
    await releaseReservations(reservations);
    throw error;
  } finally {
    await session.endSession();
  }
  return order;
};

export const updateOrderController = async (id, input, user) => {
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await Order.findById(id).session(session);
      if (!order) throw new Error("Order not found");
      if (String(order.customer.customerId) !== String(user?._id)) {
        throw new Error("You are not allowed to update this order");
      }

      if (input.status) order.status = input.status;
      if (input.deliveryStatus) order.deliveryStatus = input.deliveryStatus;
      await order.save({ session });
      if (order.status === "cancelled") {
        await OutboxEvent.create([makeOutboxRecord({
          aggregateId: order._id,
          eventType: EVENT_TYPES.ORDER_CANCELLED,
          payload: {
            orderId: order._id,
            userId: order.customer.customerId,
            status: order.status,
            deliveryStatus: order.deliveryStatus,
            reservations: order.items.map(item => item.reservationId).filter(Boolean)
          }
        })], { session });
      }
    });
  } finally {
    await session.endSession();
  }
  return order;
};

export const deleteOrderController = async (id, userId, user) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const deletedOrder = await Order.findByIdAndDelete(id, { session });
      if (!deletedOrder) throw new Error("Order not found");
      if (String(deletedOrder.customer.customerId) !== String(user?._id)) {
        throw new Error("You are not allowed to delete this order");
      }
      await OutboxEvent.create([makeOutboxRecord({
        aggregateId: deletedOrder._id,
        eventType: EVENT_TYPES.ORDER_DELETED,
        payload: {
          orderId: deletedOrder._id,
          userId: deletedOrder.customer.customerId,
          supplierIds: [...new Set(deletedOrder.items.map(item => String(item.supplierId)))],
          productIds: deletedOrder.items.map(item => item.productId),
          reservations: deletedOrder.items.map(item => item.reservationId).filter(Boolean)
        }
      })], { session });
    });
  } finally {
    await session.endSession();
  }
  return true;
};

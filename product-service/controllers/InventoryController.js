import mongoose from "mongoose";
import { Product } from "../models/Product.js";
import { InventoryReservation } from "../models/InventoryReservation.js";

export const reserveInventory = async (req, res) => {
  const { reservationId, orderKey, productId, supplierId, quantity } = req.body || {};
  if (!reservationId || !orderKey || !productId || !supplierId ||
      !Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ success: false, message: "Invalid reservation request" });
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      let reservation = await InventoryReservation.findOne({ reservationId }).session(session);
      if (reservation && (
        String(reservation.productId) !== String(productId) ||
        String(reservation.supplierId) !== String(supplierId) ||
        reservation.orderKey !== orderKey ||
        reservation.quantity !== quantity
      )) {
        throw new Error("Reservation key is already assigned to a different reservation payload");
      }
      if (reservation && reservation.status === "reserved") {
        result = { reservationId, productId, supplierId, quantity, name: reservation.reservedName, price: reservation.reservedPrice };
        return;
      }

      const product = await Product.findOneAndUpdate(
        {
          _id: productId,
          supplier: supplierId,
          stock: { $gte: quantity },
          minOrderQty: { $lte: quantity },
          isExpired: { $ne: true },
          expiryDate: { $gt: new Date() }
        },
        { $inc: { stock: -quantity } },
        { new: true, session, runValidators: true }
      );
      if (!product) throw new Error("Product unavailable, expired, wrong supplier, or insufficient stock");

      if (reservation) {
        reservation.status = "reserved";
        reservation.quantity = quantity;
        reservation.supplierId = supplierId;
        reservation.reservedName = product.name;
        reservation.reservedPrice = product.price;
        await reservation.save({ session });
      } else {
        [reservation] = await InventoryReservation.create([{
          reservationId, orderKey, productId, supplierId, quantity,
          reservedName: product.name, reservedPrice: product.price, status: "reserved"
        }], { session });
      }
      result = { reservationId, productId, supplierId, quantity, name: product.name, price: product.price };
    });
    return res.status(200).json({ success: true, reservation: result });
  } catch (error) {
    if (error.code === 11000) {
      const existing = await InventoryReservation.findOne({ reservationId }).catch(() => null);
      if (existing && existing.status === "reserved" &&
          String(existing.productId) === String(productId) &&
          String(existing.supplierId) === String(supplierId) &&
          existing.orderKey === orderKey && existing.quantity === quantity) {
        return res.status(200).json({
          success: true,
          reservation: {
            reservationId, productId, supplierId, quantity,
            name: existing.reservedName, price: existing.reservedPrice
          }
        });
      }
    }
    const status = String(error.message || "").includes("unavailable") ? 409 :
      error.code === 11000 ? 409 : 400;
    return res.status(status).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
  }
};

export const releaseInventory = async (req, res) => {
  const { reservationId } = req.body || {};
  if (!reservationId) {
    return res.status(400).json({ success: false, message: "reservationId is required" });
  }

  const session = await mongoose.startSession();
  try {
    let released = false;
    await session.withTransaction(async () => {
      const reservation = await InventoryReservation.findOne({ reservationId }).session(session);
      if (!reservation) throw new Error("Reservation not found");
      if (reservation.status === "released") return;

      const updated = await InventoryReservation.updateOne(
        { _id: reservation._id, status: "reserved" },
        { $set: { status: "released" } },
        { session }
      );
      if (updated.modifiedCount !== 1) return;

      const stockUpdate = await Product.updateOne(
        { _id: reservation.productId },
        { $inc: { stock: reservation.quantity } },
        { session }
      );
      if (stockUpdate.matchedCount !== 1) throw new Error("Product missing while releasing reservation");
      released = true;
    });
    return res.status(200).json({ success: true, released });
  } catch (error) {
    return res.status(404).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
  }
};

export const releaseOrderReservations = async (payload) => {
  const reservations = payload?.reservations || [];
  for (const reservationId of reservations) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const reservation = await InventoryReservation.findOne({ reservationId }).session(session);
        if (!reservation || reservation.status === "released") return;
        const updated = await InventoryReservation.updateOne(
          { _id: reservation._id, status: "reserved" },
          { $set: { status: "released" } },
          { session }
        );
        if (updated.modifiedCount !== 1) return;
        const stockUpdate = await Product.updateOne(
          { _id: reservation.productId },
          { $inc: { stock: reservation.quantity } },
          { session }
        );
        if (stockUpdate.matchedCount !== 1) throw new Error("Product missing while releasing order reservation");
      });
    } finally {
      await session.endSession();
    }
  }
};

import mongoose from "mongoose";

const reservationSchema = new mongoose.Schema({
  reservationId: { type: String, required: true, unique: true },
  orderKey: { type: String, required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, required: true },
  quantity: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["reserved", "released"], default: "reserved", index: true }
}, { timestamps: true });

export const InventoryReservation = mongoose.model("InventoryReservation", reservationSchema);

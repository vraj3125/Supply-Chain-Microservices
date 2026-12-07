import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
    {
        orderId: { type: String, required: true },
        idempotencyKey: { type: String, trim: true, sparse: true, unique: true },
        customer: {
            customerName: { type: String, required: true },
            customerId: { type: mongoose.Schema.Types.ObjectId },
            customerEmail: { type: String, required: true },
            customerPhoneNumber: { type: String, required: true }
        },
        delivery: {
            address: { type: String, required: true },
            distance: { type: Number, required: true },
            supplierId: { type: mongoose.Schema.Types.ObjectId },
            deliveryfee: { type: Number, required: true },
            deliveredOn: { type: Date, default: null },
            paymentmethod: { type: String, enum: ["payondelivery", "upi"], required: true },
        },
        items: [{
            productId: { type: mongoose.Schema.Types.ObjectId },
            reservationId: { type: String },
            name: { type: String, required: true },
            quantity: { type: Number, required: true },
            supplierId: { type: mongoose.Schema.Types.ObjectId },
            price: { type: Number, required: true }
        }],
        subtotal: { type: Number, required: true },
        totalprice: { type: Number, required: true },
        status: {
            type: String,
            enum: ["pending", "processing", "out of delivery", "completed", "cancelled", "confirmed"],
            default: "pending",
            required: true
        },
        deliveryStatus: {
            type: String,
            enum: ["pending", "packed", "shipped", "delivered", "cancelled"],
            default: "pending",
            required: true,
        }
    },
    {
        timestamps: true,
    }
)


export const Order = mongoose.model("Order", orderSchema);
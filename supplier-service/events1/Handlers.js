import { Supplier } from "../models/Supplier.js";

// Do not swallow errors: the consumer must be able to dead-letter failed work.
export const handleOrderCreated = async (event) => {
  if (!event?.orderId) throw new Error("orders.created requires orderId");
  const supplierIds = event.supplierIds ||
    (event.supplierId ? [event.supplierId] : []);
  if (!supplierIds.length) throw new Error("orders.created requires supplierIds");

  for (const supplierId of [...new Set(supplierIds.map(String))]) {
    const result = await Supplier.findByIdAndUpdate(
      supplierId,
      { $addToSet: { orders: event.orderId } },
      { runValidators: true }
    );
    if (!result) throw new Error(`Supplier not found: ${supplierId}`);
  }
};

export const handleOrderDeleted = async (event) => {
  if (!event?.orderId || !Array.isArray(event.supplierIds) || event.supplierIds.length === 0) {
    throw new Error("orders.deleted requires orderId and supplierIds");
  }

  for (const supplierId of event.supplierIds) {
    const result = await Supplier.findByIdAndUpdate(
      supplierId,
      { $pull: { orders: event.orderId } },
      { runValidators: true }
    );
    if (!result) throw new Error(`Supplier not found: ${supplierId}`);
  }
};

export const handleProductCreated = async (event) => {
  if (!event?.supplierId || !event?.productId) {
    throw new Error("products.created requires supplierId and productId");
  }

  const result = await Supplier.findByIdAndUpdate(
    event.supplierId,
    { $addToSet: { products: event.productId } },
    { runValidators: true }
  );

  if (!result) throw new Error(`Supplier not found: ${event.supplierId}`);
};

export const handleProductDeleted = async (event) => {
  if (!event?.supplierId || !event?.productId) {
    throw new Error("products.deleted requires supplierId and productId");
  }

  const result = await Supplier.findByIdAndUpdate(
    event.supplierId,
    { $pull: { products: event.productId } },
    { runValidators: true }
  );

  if (!result) throw new Error(`Supplier not found: ${event.supplierId}`);
};

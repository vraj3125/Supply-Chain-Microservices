import { Supplier } from "../models/Supplier.js";

export const handleOrderCreated = async (event) => {
  try {
    await Supplier.findByIdAndUpdate(
      event.supplierId,
      { $addToSet: { orders: event.orderId } }
    );

    console.log("SUPPLIER UPDATED WITH NEW ORDER");
  } catch (err) {
    console.error("Failed to update supplier with order:", err.message);
  }
};

export const handleOrderDeleted = async (event) => {
  
  try {
    for (const supplierId of event.supplierIds) {
      console.log("Supplier ID: ",supplierId)
      await Supplier.findByIdAndUpdate(supplierId, {
        $pull: { orders: event.orderId }
      });
    }
    console.log("✔ Removed order from suppliers");
  } catch (err) {
    console.error("❌ Supplier update failed:", err);
  }
};

export const handleProductCreated = async (event) => {
  try{
 
    await Supplier.findByIdAndUpdate(
        event.supplierId,
        { $addToSet: { products: event.productId } }
    );

    console.log("SUPPLIER UPDATED WITH NEW PRODUCT");
    
  }catch(error){
    console.error("❌ Failed to update products in Supplier", err);
  }
}

export const handleProductDeleted = async (event) => {
  try {
    const { productId, supplierId } = event;

    if (!supplierId || !productId) {
      console.error("❌ Missing supplierId or productId in event:", event);
      return;
    }

    await Supplier.findByIdAndUpdate(
      supplierId,
      { $pull: { products: productId } }
    );

    console.log(
      `✔ PRODUCT REMOVED → Supplier: ${supplierId}, Product: ${productId}`
    );

  } catch (error) {
    console.error("❌ Failed to remove product in Supplier:", error.message);
  }
};
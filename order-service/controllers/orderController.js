import uniqid from "uniqid";
import { Order } from "../models/Order.js";
import axios from 'axios';
import { publishEvent } from "../events/publisher.js";
import { EVENT_TYPES } from "../events/eventTypes.js";


// export const sendOrdersUpdate = async (order) => {
//   await publishOrderEvent("order.created", {
//     orderId: order.orderId,
//     id: order._id,
//     status: order.status,
//   });
// };

// GraphQL Used Version
export const createOrderController = async (input, user) => {
  
  const { delivery, supplierId, orderlist, subtotal, totalprice, deliveryStatus, status } = input;

  let userProfile;

  try{

    const response = await axios.get(`${process.env.BASE_URL}/user/profile`,
        {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      }
    );

    userProfile = response.data.user;

    if (!userProfile?._id) {
      throw new Error("Invalid user profile response");
    }

  }catch(error){
    throw new Error(`User validation failed for ID.`);
  }

  for (const item of orderlist) {
    try{
        const supplier = await axios.get(`${process.env.BASE_URL}/supplier/validate/${item.supplierId}`);

        if(!supplier.data.valid) throw new Error(`Supplier ${item.supplierId} not found`);
    }
    catch (err) {
      throw new Error(`Supplier validation failed for ID ${item.supplierId}`);
    }
  }

  const order = await Order.create({
    orderId: uniqid(),
    customer: {
      customerName: userProfile.username,
      customerId: userProfile._id,
      customerEmail: userProfile.email,
      customerPhoneNumber: userProfile.phonenumber,
    },
    delivery: { ...delivery, supplierId },
    items: orderlist,
    subtotal,
    totalprice,
    status,
    deliveryStatus,
  });

   await publishEvent(EVENT_TYPES.ORDER_CREATED, {
    orderId: order._id,
    userId: userProfile._id,
    supplierId: supplierId,
    items: orderlist,
    totalprice,
    createdAt: order.createdAt,
  });

  return order;
};

export const updateOrderController = async (id, input) => {
  const order = await Order.findById(id);
  if (!order) throw new Error("Order not found");

  if (input.status) order.status = input.status;
  if (input.deliveryStatus) order.deliveryStatus = input.deliveryStatus;

  await order.save();

//   await publishOrderEvent("order.updated", {
//     id: order._id,
//     status: order.status,
//     deliveryStatus: order.deliveryStatus,
//   });

  return order;
};

export const deleteOrderController = async (id, userId, user) => {
  
  // if (user.type !== "admin") throw new Error("Unauthorized");

  const order = await Order.findByIdAndDelete(id);
  console.log("Order to be deleted: ", order);
  if (!order) throw new Error("Order not found");

 await publishEvent(EVENT_TYPES.ORDER_DELETED, {
    orderId: order._id,
    userId: order.customer.customerId,
    supplierIds: order.items.map(item => item.supplierId),
    productIds: order.items.map(item => item.productId)
  });

  return true;
};





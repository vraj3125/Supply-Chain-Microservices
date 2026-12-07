import {
  createOrderController,
  updateOrderController,
  deleteOrderController,
} from "../controllers/orderController.js";
import { Order } from "../models/Order.js";
import redis from '../config/redis.js';

const orderListCacheKey = (userId) => `orders:list:${userId}`;

// Helper to convert Mongo order → GraphQL order
const mapOrder = (order) => ({
  id: order._id.toString(),
  ...order
});

export const resolvers = {
  Query: {
    orders: async (_, __, context) => {
      const cacheKey = orderListCacheKey(context.user._id);
      const cached = await redis.get(cacheKey);

      if (cached) {
        const parsed = JSON.parse(cached);
        return parsed.map(mapOrder);  // ⭐ FIX cached
      }

      const orders = await Order.find({ 'customer.customerId': context.user._id }).lean();
      await redis.set(cacheKey, JSON.stringify(orders), "EX", 120);

      return orders.map(mapOrder);    // ⭐ FIX db result
    },

    order: async (_, { id }, context) => {
      const cacheKey = `order:${context.user._id}:${id}`;
      const cached = await redis.get(cacheKey);

      if (cached) {
        return mapOrder(JSON.parse(cached));  // ⭐ FIX cached
      }

      const order = await Order.findOne({ _id: id, 'customer.customerId': context.user._id }).lean();
      if (!order) return null;

      await redis.set(cacheKey, JSON.stringify(order), "EX", 120);

      return mapOrder(order);   
    },
  },

  Mutation: {
    createOrder: async (_, { input }, context) => {
      const newOrder = await createOrderController(input, context.user);

      await redis.del(orderListCacheKey(context.user._id));

      return mapOrder(newOrder.toObject());   
    },

    updateOrder: async (_, { orderId, input }, context) => {
      const updatedOrder = await updateOrderController(orderId, input, context.user);

      await redis.del(orderListCacheKey(context.user._id));
      await redis.del(`order:${context.user._id}:${orderId}`);

      return mapOrder(updatedOrder.toObject()); 
    },

    deleteOrder: async (_, { orderId, userId }, context) => {
      const result = await deleteOrderController(orderId, userId, context.user);

      await redis.del(orderListCacheKey(context.user._id));
      await redis.del(`order:${context.user._id}:${orderId}`);

      return result;
    },
  },
};

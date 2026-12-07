import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { Product } from '../models/Product.js';
import { OutboxEvent } from '../models/OutboxEvent.js';
import { InventoryReservation } from '../models/InventoryReservation.js';
import { uploadImageCloudinary } from '../utils/imageUploader.js'
import { EVENT_TYPES } from "../events/eventTypes.js";
import redis from '../config/redis.js';


export const createProduct = async (req, res) => {
  try {

    const host = req.headers.host; 
    // console.log(req.body)
    const {
      name,
      category,
      price,
      unit,
      stock,
      minOrderQty,
      expiryDate,
      qualityScore,
      bulkDiscounts,
      origin,
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Image file is required",
      });
    }

    // Required field validation
    const requiredFields = { name, category, price, unit, stock, minOrderQty, expiryDate, origin };
    const missingFields = Object.entries(requiredFields)
      .filter(([_, value]) => !value && value !== 0)
      .map(([key]) => key);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(', ')}`
      });
    }

    // Validate price and quantities
    if (price <= 0 || stock < 0 || minOrderQty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Price and quantities must be positive numbers'
      });
    }

    // Validate unit
    const validUnits = ['kg', 'g', 'l', 'ml', 'pieces'];
    if (!validUnits.includes(unit)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid unit. Must be one of: ' + validUnits.join(', ')
      });
    }

    let parsedBulkDiscounts = [];
    if (bulkDiscounts) {
      try {
        parsedBulkDiscounts = JSON.parse(bulkDiscounts);
      } catch (e) {
        return res.status(400).json({
          success: false,
          message: "Invalid bulkDiscounts format. Must be valid JSON."
        });
      }
    }

    // Validate bulk discounts if provided
    if (parsedBulkDiscounts && parsedBulkDiscounts.length > 0) {
      const isValidDiscounts = parsedBulkDiscounts.every(discount =>
        discount.minQty > 0 &&
        discount.discount > 0 &&
        discount.discount < 100
      );

      if (!isValidDiscounts) {
        return res.status(400).json({
          success: false,
          message: 'Invalid bulk discount configuration'
        });
      }
    }

    const image = req.file;

    const base64Image = `data:${image.mimetype};base64,${image.buffer.toString('base64')}`;
    
    const imageN = await uploadImageCloudinary(base64Image, process.env.FOLDER_NAME);
    // Create the product object
    const productData = {
      name,
      category,
      price,
      unit,
      stock,
      minOrderQty,
      expiryDate: new Date(expiryDate),
      qualityScore: qualityScore || 0,
      origin,
      bulkDiscounts: parsedBulkDiscounts || [],
      supplier: req.user._id, // Assuming req.user is set by auth middleware
      isExpired: new Date() > new Date(expiryDate),
      image: imageN.secure_url
    };

    const session = await mongoose.startSession();
    let product;
    try {
      await session.withTransaction(async () => {
        [product] = await Product.create([productData], { session });
        await OutboxEvent.create([{
          eventId: randomUUID(),
          aggregateType: "Product",
          aggregateId: product._id,
          eventType: EVENT_TYPES.PRODUCT_CREATED,
          payload: {
            productId: product._id,
            supplierId: product.supplier,
            name: product.name,
            createdAt: product.createdAt
          }
        }], { session });
      });
    } finally {
      await session.endSession();
    }

    await redis.del("products:all");
 

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product: {
        id: product._id,
        ...productData,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt
      },
      hostFromRequest: host
    });


  } catch (error) {
    console.error('Create Product Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error creating product'
    });
  }
};


export const updateProduct = async (req, res) => {
  const productId = req.params.id;
  try {
    let parsedBulkDiscounts;
    if (req.body.bulkDiscounts) {
      try {
        parsedBulkDiscounts = JSON.parse(req.body.bulkDiscounts);
      } catch {
        return res.status(400).json({ success: false, message: "Invalid bulkDiscounts JSON" });
      }
    }

    let imageUrl;
    if (req.file) {
      const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
      const uploaded = await uploadImageCloudinary(base64Image, process.env.FOLDER_NAME);
      imageUrl = uploaded.secure_url;
    }

    const session = await mongoose.startSession();
    let product;
    try {
      await session.withTransaction(async () => {
        product = await Product.findOne({ _id: productId, supplier: req.user._id }).session(session);
        if (!product) {
          const error = new Error("Product not found or not owned by this supplier");
          error.statusCode = 404;
          throw error;
        }

        const {
          name, category, price, unit, stock, minOrderQty,
          expiryDate, qualityScore, origin
        } = req.body;

        if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
          throw new Error("Price must be a positive number");
        }
        if (minOrderQty !== undefined && (!Number.isInteger(Number(minOrderQty)) || Number(minOrderQty) < 1)) {
          throw new Error("minOrderQty must be a positive integer");
        }
        if (stock !== undefined && (!Number.isFinite(Number(stock)) || Number(stock) < 0)) {
          throw new Error("Stock must be a non-negative number");
        }

        product.name = name ?? product.name;
        product.category = category ?? product.category;
        product.price = price !== undefined ? Number(price) : product.price;
        product.unit = unit ?? product.unit;
        product.minOrderQty = minOrderQty !== undefined ? Number(minOrderQty) : product.minOrderQty;
        product.qualityScore = qualityScore !== undefined ? Number(qualityScore) : product.qualityScore;
        product.origin = origin ?? product.origin;
        product.bulkDiscounts = parsedBulkDiscounts ?? product.bulkDiscounts;
        product.expiryDate = expiryDate ? new Date(expiryDate) : product.expiryDate;
        product.isExpired = new Date() > new Date(product.expiryDate);
        product.image = imageUrl ?? product.image;

        if (stock !== undefined) {
          const reserved = await InventoryReservation.aggregate([
            { $match: { productId: product._id, status: "reserved" } },
            { $group: { _id: null, quantity: { $sum: "$quantity" } } }
          ]).session(session);
          const reservedQuantity = reserved[0]?.quantity || 0;
          if (Number(stock) < reservedQuantity) {
            const error = new Error(`Stock cannot be lower than ${reservedQuantity} units already reserved`);
            error.statusCode = 409;
            throw error;
          }
          // Supplier input is total physical stock; reserved units remain unavailable.
          product.stock = Number(stock) - reservedQuantity;
        }

        await product.save({ session });
      });
    } finally {
      await session.endSession();
    }

    await redis.del(`product:${productId}`);
    await redis.del("products:all");
    return res.status(200).json({ success: true, message: "Product updated successfully", product });
  } catch (error) {
    console.error("Update Product Error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message
    });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    const session = await mongoose.startSession();
    let product;
    try {
      await session.withTransaction(async () => {
        const activeReservation = await InventoryReservation.exists({
          productId,
          status: "reserved"
        }).session(session);
        if (activeReservation) {
          const error = new Error("Cannot delete a product with active inventory reservations");
          error.statusCode = 409;
          throw error;
        }
        product = await Product.findOneAndDelete(
          { _id: productId, supplier: req.user._id },
          { session }
        );
        if (!product) {
          const error = new Error("Product not found or not owned by this supplier");
          error.statusCode = 404;
          throw error;
        }
        await OutboxEvent.create([{
          eventId: randomUUID(),
          aggregateType: "Product",
          aggregateId: product._id,
          eventType: EVENT_TYPES.PRODUCT_DELETED,
          payload: { productId: product._id, supplierId: product.supplier }
        }], { session });
      });
    } finally {
      await session.endSession();
    }

    await redis.del(`product:${productId}`);
    await redis.del("products:all");
    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
      productId
    });
  } catch (error) {
    console.error("Delete Product Error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message
    });
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const host = req.headers.host;
    const cacheKey = "products:all";
    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json({ success: true,message:"Cache Hit", products: JSON.parse(cached), cached: true , hostFromRequest: host});
    }

    const products = await Product.find().lean();
    await redis.set(cacheKey, JSON.stringify(products), "EX", 300); // 5 min
    return res.json({ success: true, message:"Successfully fetched all products", products ,hostFromRequest: host});

  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message:"Error in fetching all products" });
  }
};

export const getProductById = async (req, res) => {
  try {
    const host = req.headers.host;
    const { id } = req.params;
    const cacheKey = `product:${id}`;
    const cached = await redis.get(cacheKey);
    if (cached) return res.json({ success: true, message:"Cache Hit", product: JSON.parse(cached), cached: true, hostFromRequest: host });

    const product = await Product.findById(id).lean();
    if (!product) return res.status(404).json({ success: false });

    await redis.set(cacheKey, JSON.stringify(product), "EX", 600);
    return res.json({ success: true, message:"successfully fetch product by Id" ,product, hostFromRequest: host });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message:"Error in fetching product by Id" });
  }
};



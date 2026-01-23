import mongoose from 'mongoose';

const bulkDiscountSchema = new mongoose.Schema({
  minQty: {
    type: Number,
    required: true
  },
  discount: {
    type: Number,
    required: true
  }
}, { _id: false });

const productSchema = new mongoose.Schema({

  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    enum: ['Vegetables', 'Fruits', 'Dairy', 'Spices', 'Breads'],
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    required: true,
    enum: ['kg', 'g', 'l', 'ml', 'pieces']
  },
  stock: {
    type: Number,
    required: true,
    min: 0
  },
  minOrderQty: {
    type: Number,
    required: true,
    min: 1
  },
  qualityScore: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  expiryDate: {
    type: Date,
    required: true
  },
  isExpired: {
    type: Boolean,
    default: false
  },
  bulkDiscounts: {
    type: [bulkDiscountSchema],
    default: []
  },
  origin: {
    type: String,
    required: true
  },
  supplier: {
    type: mongoose.Schema.Types.ObjectId,
  },
  image: {
    type: String
  },
  product_embeddings: {
    type: Array,
    required: false
  }
}, {
  timestamps: true
})


export const Product = mongoose.model("Product", productSchema);
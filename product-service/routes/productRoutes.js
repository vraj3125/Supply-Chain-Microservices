import express from 'express';
import { authenticateUser } from '../middleware/AuthMiddleware.js';
import { createProduct, deleteProduct, updateProduct, getAllProducts, getProductById } from '../controllers/ProductController.js';
import { rateLimit } from 'express-rate-limit';
import multer from "multer";
import { authenticateInternalService } from '../middleware/InternalServiceAuth.js';
import { reserveInventory, releaseInventory } from '../controllers/InventoryController.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const router = express.Router();


const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 50,
    standardHeaders: 'draft-8',
    legacyHeaders: false,

})

const productIdLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 2,
  message: {
    success: false,
    message: "Too many requests for product details. Try again later."
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

router.post('/internal/reservations/reserve', authenticateInternalService, reserveInventory);
router.post('/internal/reservations/release', authenticateInternalService, releaseInventory);

router.post('/create-product', authenticateUser,limiter, upload.single('image'), createProduct);
router.delete("/delete-product/:id", authenticateUser, limiter, deleteProduct);
router.put("/update-product/:id", authenticateUser, upload.single("image"), updateProduct);
router.get("/", getAllProducts);
router.get("/:id", productIdLimiter, getProductById);

export default router;
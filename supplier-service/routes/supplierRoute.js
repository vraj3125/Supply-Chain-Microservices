import express from "express";
import { rateLimit } from 'express-rate-limit';
import { login, signup , profile, addProductToSupplier, validateSupplier } from "../controllers/SupplierController.js";
import { authenticateUser } from '../middleware/AuthMiddleware.js';


const router = express.Router();

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,

})

router.post("/login", limiter, login);

router.post("/signup", limiter, signup);

router.get("/profile", authenticateUser, profile);

router.get("/validate/:supplierId", validateSupplier);

router.put('/supplier/add-product/:supplierId', addProductToSupplier);


export default router;
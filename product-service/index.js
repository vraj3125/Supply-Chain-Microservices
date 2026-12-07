import "./instrumentation.js";
import { metricsMiddleware, metricsHandler } from "./observability/metrics.js";
import express from 'express';
import dotenv from 'dotenv';
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import productRoutes from './routes/productRoutes.js';
import { cloudinaryConnect } from './config/cloudinary.js';
import { startConsumer } from './events/consumer.js';
import { EVENT_TYPES } from './events/eventTypes.js';
import { releaseOrderReservations } from './controllers/InventoryController.js';
import { startOutboxDispatcher, stopOutboxDispatcher } from './events/outboxDispatcher.js';

dotenv.config();

const app = express();
app.use(metricsMiddleware);
app.get('/metrics', metricsHandler);
const port = process.env.PORT || 3003;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'product-service' }));
app.use('/', productRoutes);

// Ensure MongoDB is ready before exposing the service.
await connect();
startOutboxDispatcher();
cloudinaryConnect();
await startConsumer(process.env.SERVICE_QUEUE, new Map([
  [EVENT_TYPES.ORDER_DELETED, releaseOrderReservations],
  [EVENT_TYPES.ORDER_CANCELLED, releaseOrderReservations]
]));

app.listen(port, () => {
  console.log(`Product Service is listening on port ${port}.`);
});

process.once("SIGTERM", () => stopOutboxDispatcher());
process.once("SIGINT", () => stopOutboxDispatcher());

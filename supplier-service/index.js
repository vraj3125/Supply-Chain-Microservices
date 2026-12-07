import "./instrumentation.js";
import { metricsMiddleware, metricsHandler } from "./observability/metrics.js";
import express from 'express';
import dotenv from 'dotenv';
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import supplierRoutes from './routes/supplierRoute.js';
import { startConsumer } from "./events1/consumer.js";
import { EVENT_TYPES } from "./events1/eventTypes.js";
import { handleOrderCreated, handleOrderDeleted, handleProductCreated, handleProductDeleted } from "./events1/Handlers.js";

dotenv.config();

const app = express();
app.use(metricsMiddleware);
app.get('/metrics', metricsHandler);
const port = process.env.PORT || 3002;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'supplier-service' }));
app.use('/', supplierRoutes);

// Fail startup rather than silently running without persistence or event handling.
await connect();
await startConsumer(
  process.env.SERVICE_QUEUE,
  new Map([
    [EVENT_TYPES.ORDER_CREATED, handleOrderCreated],
    [EVENT_TYPES.ORDER_DELETED, handleOrderDeleted],
    [EVENT_TYPES.PRODUCT_CREATED, handleProductCreated],
    [EVENT_TYPES.PRODUCT_DELETED, handleProductDeleted]
  ])
);

app.listen(port, () => {
  console.log(`Supplier Service is listening on port ${port}.`);
});

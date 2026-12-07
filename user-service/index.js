import "./instrumentation.js";
import { metricsMiddleware, metricsHandler } from "./observability/metrics.js";
import express from 'express';
import dotenv from 'dotenv';
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import userRoutes from './routes/UserRoute.js';
import { startConsumer } from "./events/consumer.js";
import { EVENT_TYPES } from "./events/eventTypes.js";
import { handleOrderCreated, handleOrderDeleted } from "./events/orderHandlers.js";

dotenv.config();

const app = express();
app.use(metricsMiddleware);
app.get('/metrics', metricsHandler);
const port = process.env.PORT || 3001;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'user-service' }));
app.use('/', userRoutes);

// Do not accept traffic until required infrastructure is ready.
await connect();
await startConsumer(
  process.env.SERVICE_QUEUE,
  new Map([
    [EVENT_TYPES.ORDER_CREATED, handleOrderCreated],
    [EVENT_TYPES.ORDER_DELETED, handleOrderDeleted]
  ])
);

app.listen(port, () => {
  console.log(`User Service is listening on port ${port}.`);
});

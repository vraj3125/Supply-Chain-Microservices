import "./instrumentation.js";
import { metricsMiddleware, metricsHandler } from "./observability/metrics.js";
import express from 'express';
import dotenv from 'dotenv';
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from '@as-integrations/express5';
import { typeDefs } from "./graphql/schema.js";
import { resolvers } from "./graphql/resolver.js";
import { authenticateUser } from './middleware/AuthMiddleware.js';
import { startOutboxDispatcher, stopOutboxDispatcher } from './events/outboxDispatcher.js';

dotenv.config();

const app = express();
app.use(metricsMiddleware);
app.get('/metrics', metricsHandler);
const port = process.env.PORT || 3004;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// Health probes must not require an end-user JWT.
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'order-service' }));
app.use(authenticateUser);

await connect();
startOutboxDispatcher();

const server = new ApolloServer({ typeDefs, resolvers });
await server.start();

app.use(
  "/graphql",
  expressMiddleware(server, {
    context: async ({ req }) => ({ user: req.user })
  })
);

app.listen(port, () => {
  console.log(`Order Service is listening on port ${port}.`);
});

const shutdown = async (signal) => {
  console.log(`${signal} received; shutting down Order Service`);
  stopOutboxDispatcher();
  await server.stop();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

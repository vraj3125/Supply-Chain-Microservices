import "./instrumentation.js";
import { metricsMiddleware, metricsHandler } from "./observability/metrics.js";
import express from 'express';
import expressProxy from 'express-http-proxy';
import dotenv from 'dotenv';
import { CircuitBreaker } from './circuitBreaker.js';

dotenv.config();

const app = express();
app.use(metricsMiddleware);
app.get('/metrics', metricsHandler);
const port = process.env.PORT || 3000;
const FAILURE_THRESHOLD = 3;
const HEALTH_INTERVAL_MS = 5_000;

const productInstances = [
  { url: process.env.PRODUCT_SERVICE_1 || "http://product-service-1:3003", breaker: new CircuitBreaker(), healthy: true, probeInFlight: false },
  { url: process.env.PRODUCT_SERVICE_2 || "http://product-service-2:3003", breaker: new CircuitBreaker(), healthy: true, probeInFlight: false }
];
let nextInstance = 0;

app.get("/health", (_req, res) => res.status(200).json({ status: "ok", service: "api-gateway" }));
app.use('/user', expressProxy(process.env.USER_SERVICE));
app.use('/supplier', expressProxy(process.env.SUPPLIER_SERVICE));
app.use('/order', expressProxy(process.env.ORDER_SERVICE));

const recordFailure = (instance) => {
  const state = instance.breaker.recordFailure();
  if (state.state === "open") {
    instance.healthy = false;
    console.warn(`Circuit OPEN for ${instance.url}`);
  }
};

const recordSuccess = (instance) => {
  instance.breaker.recordSuccess();
  instance.healthy = true;
};

const chooseProductInstance = () => {
  const now = Date.now();
  for (let offset = 0; offset < productInstances.length; offset += 1) {
    const index = (nextInstance + offset) % productInstances.length;
    const instance = productInstances[index];
    const circuitReady = instance.breaker.canRoute();
    if (instance.healthy && circuitReady && !instance.probeInFlight) {
      nextInstance = (index + 1) % productInstances.length;
      return instance;
    }
  }
  return null;
};

app.use("/product", (req, res, next) => {
  const instance = chooseProductInstance();
  if (!instance) {
    return res.status(503).json({
      success: false,
      message: "Product service temporarily unavailable",
      retryable: true
    });
  }

  const proxy = expressProxy(instance.url, {
    userResDecorator: (proxyResData, proxyRes) => {
      if (proxyRes.statusCode >= 500) recordFailure(instance);
      else recordSuccess(instance);
      return proxyResData;
    },
    proxyErrorHandler: (error, response, proxyNext) => {
      recordFailure(instance);
      console.error(`Product proxy failed [${instance.url}]:`, error.message);
      if (response.headersSent) return proxyNext(error);
      return response.status(502).json({ success: false, message: "Product service request failed" });
    }
  });

  return proxy(req, res, next);
});

// A successful health probe closes a circuit; failures keep it unavailable.
// When cooldown expires, a successful probe is the half-open test.
const probeProductInstances = async () => {
  await Promise.all(productInstances.map(async (instance) => {
    if (instance.probeInFlight) return;
    if (!instance.breaker.canRoute()) return;
    instance.probeInFlight = true;
    try {
      const response = await fetch(`${instance.url}/health`, { signal: AbortSignal.timeout(2_000) });
      if (!response.ok) throw new Error(`health returned ${response.status}`);
      recordSuccess(instance);
    } catch {
      instance.healthy = false;
      recordFailure(instance);
    } finally {
      instance.probeInFlight = false;
    }
  }));
};

const healthTimer = setInterval(() => void probeProductInstances(), HEALTH_INTERVAL_MS);
healthTimer.unref();

app.listen(port, () => {
  console.log(`API-Gateway is listening on port ${port}`);
  void probeProductInstances();
});

process.once("SIGTERM", () => clearInterval(healthTimer));
process.once("SIGINT", () => clearInterval(healthTimer));

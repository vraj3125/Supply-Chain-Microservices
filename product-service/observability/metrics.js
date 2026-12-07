import client from "prom-client";

const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

const requests = new client.Counter({
  name: "http_requests_total",
  help: "Total HTTP requests received",
  labelNames: ["method", "route", "status"],
  registers: [registry]
});
const duration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry]
});

export const metricsMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.once("finish", () => {
    const route = req.route?.path ? `${req.baseUrl || ""}${req.route.path}` : "unmatched";
    const labels = { method: req.method, route, status: String(res.statusCode) };
    requests.inc(labels);
    duration.observe(labels, Number(process.hrtime.bigint() - start) / 1e9);
  });
  next();
};

export const metricsHandler = async (_req, res) => {
  res.set("Content-Type", registry.contentType);
  res.end(await registry.metrics());
};

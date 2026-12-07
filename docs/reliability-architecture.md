# Reliability and distributed-systems implementation

## Local startup

1. Copy `.env.example` to `.env` at the repository root and replace
   `INTERNAL_SERVICE_TOKEN` with a long random secret. Compose injects this
   same token into Order Service and both Product Service instances.
2. Keep each service's existing `.env` file and service-specific MongoDB
   database name, credentials, RabbitMQ, Redis, JWT, BASE_URL, and Cloudinary
   settings unchanged.
3. Ensure the Order Service `MONGODBURL` points to the Compose MongoDB host
   (`mongo:27017`) and its existing database. The Order Service appends
   `replicaSet=rs0` automatically. Product Service also enables the replica
   set option for inventory transactions.
4. Run `docker compose up --build`.

Compose initializes a **single-node MongoDB replica set** because the order
and inventory workflows use MongoDB transactions. This is a local development
topology, not a highly available MongoDB deployment. Do not delete the
`mongo-data` volume unless you intend to reset local data.

## Order creation saga

1. The Order Service authenticates the customer and validates suppliers.
2. It asks Product Service to reserve each requested quantity. Product Service
   atomically decrements stock only when the product belongs to the supplier,
   is not expired, meets the minimum order quantity, and has sufficient stock.
3. The reservation ID is deterministic for the order idempotency key and item
   position. Repeated reserve requests for the same reservation are idempotent.
4. Product Service returns the authoritative product name and price. Order
   totals are recalculated server-side; client-supplied item prices and totals
   are not trusted.
5. The Order Service writes the order and its `orders.created` outbox event in
   one MongoDB transaction. Product creation/deletion likewise writes its
   product document and `products.created`/`products.deleted` event atomically.
6. If order persistence fails, the Order Service compensates by releasing
   reservations. If a transaction result is ambiguous, it checks the order's
   idempotency record before compensating.
7. On order deletion, the Order Service transactionally deletes the order and
   records an outbox event. Product Service consumes that event and releases
   the corresponding reservations.

Send a stable `idempotencyKey` in `createOrder(input: ...)` to deduplicate
client retries. If omitted, the service generates a unique key for that
request, which cannot deduplicate a later independent retry.

## Transactional outbox and delivery semantics

Order and Product writes and their outbox records share MongoDB transactions.
Each service's dispatcher
claims due events with a lease, publishes persistent RabbitMQ messages using
publisher confirms, and marks them published only after broker confirmation.
Failures receive exponential retry delays. If the process dies after RabbitMQ
accepts an event but before the outbox row is marked published, the event can
be published again after the lease expires. Consumers therefore need
idempotent handlers; the user/supplier handlers use set-based updates, and
inventory release is guarded by reservation state.

Failed consumer messages are copied to durable service-specific dead-letter
queues before the original delivery is acknowledged. If the DLQ publish is
not confirmed, the original message is requeued.

## API Gateway product routing

The Gateway distributes product requests across the two Product Service
instances. It probes each instance's `/health` endpoint, tracks consecutive
proxy failures, opens a circuit after three failures, and allows health probes
to close the circuit after the cooldown. If no instance is eligible, it returns
HTTP 503 rather than routing to a known-unhealthy instance.

## Operational notes and known boundaries

- The MongoDB replica set in Compose has one member. It enables transactions
  but does not provide database failover or production HA.
- Inventory reservations are persisted in Product Service. If a compensation
  call itself fails, the service logs the reservation IDs for reconciliation;
  inspect `InventoryReservation` records before manually changing stock.
- RabbitMQ delivery is at-least-once, not exactly-once. Event consumers must
  remain idempotent.
- Redis caching is not a source of truth. Inventory reservation operations
  always update MongoDB.
- UPI is still only a payment-method selection; this project does not integrate
  a payment gateway or claim that UPI payments are settled.
- Docker runtime and multi-service failure scenarios must be exercised in the
  target environment before describing the stack as production-ready.


## Observability

- Prometheus scrapes `/metrics` from the Gateway and each service.
- Grafana is exposed at `http://localhost:3006` with a provisioned
  **Supply Chain Service Health** dashboard.
- Prometheus is exposed at `http://localhost:9090`.
- Jaeger UI is exposed at `http://localhost:16686`.
- OpenTelemetry auto-instrumentation exports traces over OTLP/HTTP to the
  Collector on port 4318; the Collector exports them to Jaeger.
- API Gateway product routing uses a tested circuit-breaker state machine:
  three consecutive failures open the circuit, health probes act as the
  half-open check after cooldown, and successful probes close it.

## Automated checks

- `cd api-gateway && npm test` — circuit-breaker state tests.
- `cd order-service && npm test` — order outbox retry and claim-policy tests.
- `cd product-service && npm test` — product outbox retry-policy tests.
- GitHub Actions checks JavaScript syntax, installs backend dependencies,
  runs both unit-test suites, and builds the frontend.

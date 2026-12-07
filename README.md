# Supply Chain Management System
### Microservices, event-driven workflows, and reliability patterns

A containerized supply-chain application that connects customers and suppliers. Customers browse products and place orders; suppliers manage their catalogue; independent services own their application data and communicate through synchronous APIs and asynchronous RabbitMQ events.

> **Architecture-documentation note:** This README explains both (1) the functionality present in this repository and (2) the broader target architecture used to reason about a production-style distributed system. Sections labelled **Implemented** describe code in this branch. Sections labelled **Architecture design / extension** describe the intended design and are not a claim that every component is currently implemented or production-validated. Use the implementation-status table near the end when describing this project in interviews.

---

## 1. Goals and design principles

- Split the business domain into independently deployable services.
- Keep data ownership inside the service responsible for that domain.
- Put a single API Gateway between clients and internal services.
- Use REST/GraphQL for request-response operations and RabbitMQ for asynchronous events.
- Use Redis for read-heavy caching, without treating cache data as the source of truth.
- Make order and inventory operations resilient to retries and partial failures.
- Make service health, message delivery, and operational behaviour observable.

The system demonstrates microservice and distributed-systems concepts. It is a learning and interview project, not a claim of a fully production-hardened deployment.

## 2. High-level architecture

```mermaid
flowchart TB
    Client[Web / API Client] --> Gateway[API Gateway]
    Gateway --> User[User Service]
    Gateway --> Supplier[Supplier Service]
    Gateway --> ProductA[Product Service - Instance 1]
    Gateway --> ProductB[Product Service - Instance 2]
    Gateway --> Order[Order Service]

    User --> UserDB[(User MongoDB)]
    Supplier --> SupplierDB[(Supplier MongoDB)]
    ProductA --> ProductDB[(Product MongoDB)]
    ProductB --> ProductDB
    Order --> OrderDB[(Order MongoDB)]

    ProductA --> Redis[(Redis Cache)]
    Order --> Redis

    User <--> Broker[(RabbitMQ)]
    Supplier <--> Broker
    ProductA <--> Broker
    Order <--> Broker

    Gateway --> Metrics[Prometheus Metrics]
    User --> Metrics
    Supplier --> Metrics
    ProductA --> Metrics
    Order --> Metrics
    Gateway -. traces .-> OTel[OpenTelemetry Collector]
    Order -. traces .-> OTel
    ProductA -. traces .-> OTel
    OTel --> Jaeger[Jaeger]
    Metrics --> Grafana[Grafana]
```

The diagram shows logical responsibilities and intended communication paths. It does not mean every arrow is an active integration in every service. See the implementation status below.

## 3. Service boundaries and responsibilities

### API Gateway
**Implemented**
- Single external entry point for User, Supplier, Order, and Product APIs.
- Routes requests to the corresponding internal service.
- Distributes Product requests across two Product Service instances.
- Exposes health and metrics endpoints.
- Uses a circuit-breaker state machine and health probing for Product Service routing.

**Architecture design / extension**
- A gateway can also centralize request correlation IDs, authentication enforcement, request-size limits, API versioning, and consistent error mapping. Those capabilities should only be described as implemented if the corresponding middleware is enabled and tested.

### User Service
- Owns customer registration, login, authentication, and customer profile data.
- Stores its data in its own MongoDB database.
- Consumes relevant order lifecycle events to maintain the customer's order references.
- Uses idempotent set-based updates for event-driven order-reference changes.

### Supplier Service
- Owns supplier registration, login, authentication, and supplier profile data.
- Stores supplier data separately from customer, product, and order data.
- Maintains supplier-side references to products and orders from relevant events.

### Product Service
- Owns product catalogue data, supplier association, price, available stock, minimum order quantity, and expiry information.
- Runs as two service instances behind the API Gateway.
- Uses Redis for cacheable catalogue reads.
- Exposes protected internal inventory reservation and release operations for the Order Service.
- Uses conditional MongoDB updates to prevent stock from being decremented below the available quantity.
- Persists inventory reservation state so repeated reservation/release requests can be handled safely.
- Writes product lifecycle events through its outbox workflow.

### Order Service
- Owns customer orders and order lifecycle state.
- Exposes the order API through GraphQL (and the service's configured HTTP routes).
- Validates the authenticated customer and order input.
- Requests authoritative product details and inventory reservations from Product Service rather than trusting client-supplied prices.
- Recalculates order totals from reserved product prices.
- Uses an idempotency key to make repeated create requests safe.
- Stores order lifecycle events in an outbox as part of the order database transaction.

## 4. Data ownership and storage

The system follows the **database-per-service** principle logically: each service owns its collections and other services do not directly query its database as part of normal application flows.

| Component | Data it owns / stores |
|---|---|
| User Service | Customer accounts and customer order references |
| Supplier Service | Supplier accounts and supplier product/order references |
| Product Service | Product catalogue and inventory reservation records |
| Order Service | Orders, idempotency information, and outbox events |
| Redis | Rebuildable cached responses / frequently accessed data |
| RabbitMQ | In-flight messages and durable dead-letter queues |

**Important distinction:** A shared MongoDB server can host separate logical databases for local development. Database-per-service is about ownership and access boundaries; it does not require a separate physical MongoDB cluster for every service.

### Consistency model
- A service's own MongoDB database is the source of truth for its domain.
- Redis is a cache and can be evicted or rebuilt.
- RabbitMQ provides asynchronous, at-least-once delivery; consumers must tolerate duplicate delivery.
- Cross-service workflows are eventually consistent. The system does not provide one global ACID transaction across all services.

## 5. Main business workflows

### 5.1 Supplier creates a product
1. Supplier authenticates and submits product details.
2. API Gateway routes the request to Product Service.
3. Product Service validates supplier ownership and product fields.
4. Product data is persisted.
5. The Product Service outbox records a product-created event in the same MongoDB transaction.
6. The dispatcher publishes the event to RabbitMQ; interested services update their own references asynchronously.
7. Relevant product cache entries are invalidated.

### 5.2 Customer browses products
1. Client sends a catalogue request through the API Gateway.
2. Gateway chooses an eligible Product Service instance.
3. Product Service checks Redis for a cached response.
4. On a cache miss, Product Service reads MongoDB and populates the cache.
5. The response is returned through the Gateway.

A cache must never be used to authorize a stock reservation. Inventory writes are checked against MongoDB.

### 5.3 Customer places an order — reservation workflow
**Implemented workflow in this branch**
1. Customer sends an authenticated create-order request with an idempotency key.
2. Order Service validates the order and delivery input.
3. For each item, Order Service calls Product Service's internal reservation endpoint using a service-to-service token.
4. Product Service checks product/supplier association, expiry, minimum quantity, and available stock.
5. Product Service atomically decrements stock and records the reservation. Repeating the same reservation request returns the existing reservation instead of decrementing stock again.
6. Product Service returns the authoritative product name and price. Order Service calculates the totals from these values.
7. Order Service writes the order and its `orders.created` outbox event in one MongoDB transaction.
8. The outbox dispatcher publishes the event to RabbitMQ. User and Supplier services consume relevant events to maintain their own references.
9. If order persistence fails after reservations were made, Order Service attempts compensating release calls.

**Why this is a distributed workflow:** the Order Service and Product Service have separate databases. A MongoDB transaction cannot atomically include both services. Inventory reservation and compensation therefore form a Saga-style workflow rather than a cross-database transaction.

### 5.4 Cancellation / deletion and compensation
- Order lifecycle changes are persisted with an outbox event.
- Product Service consumes the relevant cancellation/deletion event and releases the associated inventory reservations.
- Reservation state prevents a duplicate release from adding stock back more than once.
- If a compensation call fails, it requires operational reconciliation; a distributed workflow cannot assume that every remote call will always succeed.

### 5.5 Saga pattern — conceptual explanation
A Saga is a sequence of local transactions across services, with compensating actions for failures.

| Forward action | Compensating action |
|---|---|
| Reserve item stock in Product Service | Release that reservation |
| Persist order in Order Service | If persistence fails, release reservations |
| Cancel/delete order | Release reservations through an event |

This project implements the reservation/release compensation path. A generalized Saga coordinator with persisted step state, deadlines, operator replay, and full workflow visualization is an architecture extension unless separately implemented.

## 6. Messaging architecture — RabbitMQ

### Event flow
- Services publish domain events to the `microservices` topic exchange.
- Consumers bind durable service queues to the routing keys they handle.
- Events are JSON messages with identifiers and metadata.
- Consumers acknowledge a message only after its handler succeeds.
- Failed messages are transferred to durable service-specific dead-letter queues (DLQs). If the DLQ publish is not confirmed, the original delivery is requeued.

Example event names:
- `orders.created`
- `orders.deleted` / cancellation lifecycle events
- `products.created`
- `products.deleted`

### Delivery guarantees and failure modes
RabbitMQ plus an outbox provides **at-least-once delivery**, not exactly-once processing.

| Failure | Expected behaviour |
|---|---|
| Consumer process stops before ack | Broker can redeliver the message |
| Handler fails | Message is sent to the service DLQ |
| DLQ publish cannot be confirmed | Original message is requeued |
| Publisher loses connection | Outbox event remains pending and can be retried |
| Event is delivered twice | Handler must be idempotent |
| Service is unavailable | Messages remain in durable queues until consumption resumes |

The current consumer implementation has bounded prefetch and reconnect attempts. DLQ handling is not the same as a delayed retry queue: messages moved to the DLQ need inspection and an explicit replay/redrive process.

## 7. Transactional Outbox pattern

### The dual-write problem
A naïve service might:
1. Save a business record to MongoDB.
2. Publish an event to RabbitMQ.

If the database write succeeds but RabbitMQ is unavailable, other services never learn about the change. If the event is published first and the database write fails, consumers receive an event for data that does not exist.

### Outbox solution
The service writes its business document and an outbox record in the **same local MongoDB transaction**. A background dispatcher:
1. Claims due outbox records using a lease.
2. Publishes persistent messages to RabbitMQ.
3. Waits for publisher confirmation.
4. Marks the outbox record as published only after confirmation.
5. Schedules failed deliveries with bounded exponential backoff.

A crash after broker confirmation but before the outbox row is marked published can cause a duplicate publish. This is why consumers and business operations must be idempotent.

**Implemented in this branch:** Order Service and Product Service outbox workflows. The same architecture can be applied to additional services as their event-producing operations are migrated.

## 8. Idempotency and concurrency control

### Order idempotency
A client-generated idempotency key identifies one logical order-creation attempt. A retry with the same key should return the already-created order rather than creating a second order or reserving stock again.

### Inventory concurrency
Stock reservation uses a conditional database update equivalent to:

```js
findOneAndUpdate(
  { _id: productId, stock: { $gte: requestedQuantity } },
  { $inc: { stock: -requestedQuantity } }
)
```

MongoDB applies the condition and decrement atomically to the product document. Concurrent requests therefore cannot both successfully reserve stock that is no longer available.

### Why idempotency matters
Network timeouts are ambiguous: the client may not know whether the server completed the operation. Retrying without an idempotency key can create duplicate orders or reservations.

## 9. API Gateway resilience and circuit breaker

The Product Service has two instances. The Gateway selects an eligible instance and monitors health.

Circuit-breaker states:
- **Closed:** requests are allowed; failures are counted.
- **Open:** requests are stopped from going to the failing instance.
- **Half-open / probe:** after the cooldown, a health probe checks whether the instance has recovered.
- **Closed again:** successful recovery makes the instance eligible for traffic.

The intent is to avoid repeatedly sending requests to a known-unhealthy dependency and to allow the healthy Product Service instance to continue serving traffic.

**Architecture extension:** a fully generalized gateway resilience layer would also apply per-route timeouts, bounded retries for safe/idempotent requests, bulkheads, request budgets, and consistent fallback responses. Retries must not be applied blindly to non-idempotent writes.

## 10. Caching strategy

- Product and Order read paths may use Redis to reduce repeated database reads.
- Cache keys should include the relevant user/resource scope where responses are user-specific.
- Mutations invalidate affected cache entries.
- Cache misses fall back to the owning service's database.
- Inventory availability is always validated against MongoDB during reservation.

Redis improves read performance but does not replace durable persistence, transaction processing, or concurrency control.

## 11. Observability and operations

The observability stack configured in this branch is intended to provide:
- **Prometheus:** scrape service metrics such as request counts and latency.
- **Grafana:** visualize service health and request behaviour.
- **OpenTelemetry:** collect distributed traces across instrumented Node.js services.
- **Jaeger:** inspect trace spans and understand cross-service latency.

Local endpoints (when the Compose stack is running):
| Component | Address |
|---|---|
| API Gateway | `http://localhost:3000` |
| Prometheus | `http://localhost:9090` |
| Grafana | `http://localhost:3006` |
| Jaeger UI | `http://localhost:16686` |
| RabbitMQ Management | `http://localhost:15672` |

Health and metrics endpoints are exposed by the services configured for monitoring. Actual metric coverage and trace propagation depend on each service's instrumentation; a configured dashboard does not by itself prove every business operation is instrumented.

## 12. Local development topology

Docker Compose runs the application services and supporting infrastructure:
- API Gateway
- User Service
- Supplier Service
- two Product Service instances
- Order Service
- MongoDB
- RabbitMQ
- Redis
- Prometheus, Grafana, OpenTelemetry Collector, and Jaeger (where enabled in Compose)

The local MongoDB configuration uses a **single-node replica set** to support MongoDB transactions. This enables transaction semantics in local development but does not provide database high availability or failover.

### Start the system
1. Copy the root `.env.example` to `.env` and configure a strong `INTERNAL_SERVICE_TOKEN`.
2. Configure each service's environment file with its own MongoDB database name and required JWT, RabbitMQ, Redis, and application settings.
3. Make sure the Order Service and Product Service use the same internal service token.
4. Start the stack:

```bash
docker compose up --build
```

Do not commit real credentials or production secrets. The exact environment variables required by each service are defined by its configuration and environment example files.

## 13. Technology stack

| Area | Technologies |
|---|---|
| Backend | Node.js, Express.js |
| API styles | REST, GraphQL |
| Persistence | MongoDB, Mongoose |
| Cache | Redis |
| Messaging | RabbitMQ, AMQP |
| Gateway | Express-based API Gateway, proxy routing |
| Resilience | Circuit breaker, health checks, idempotency, outbox, DLQ |
| Distributed workflow | Inventory reservation and compensating release (Saga-style) |
| Containers | Docker, Docker Compose |
| Observability | Prometheus, Grafana, OpenTelemetry, Jaeger |

## 14. Implementation status and honest interview positioning

| Capability | Status in this branch | How to describe it |
|---|---|---|
| Independent User, Supplier, Product, Order services | Implemented | Microservice decomposition and service ownership |
| API Gateway and two Product instances | Implemented | Gateway routing and horizontal service instances |
| MongoDB and Redis integration | Implemented | Persistence and caching |
| RabbitMQ events and durable queues | Implemented | Asynchronous event-driven communication |
| Publisher confirms and consumer acknowledgements | Implemented | Safer broker delivery handling |
| Durable DLQs | Implemented | Failed-message isolation; manual redrive still needs an operational process |
| Order and Product outbox dispatchers | Implemented in this branch | Transactional outbox with retry and at-least-once delivery |
| Inventory reservation/release | Implemented in this branch | Atomic stock decrement and compensating release |
| Order idempotency | Implemented in this branch | Deduplication of create-order retries |
| Circuit breaker for Product routing | Implemented in this branch | Failure isolation for Product Service instances |
| Prometheus/Grafana/OpenTelemetry/Jaeger configuration | Configured in this branch | Observability foundation; validate actual metric/trace coverage |
| Full generalized Saga orchestration | Design / extension | Persisted workflow coordinator and operator recovery |
| Delayed retry queues and automatic DLQ redrive | Design / extension | Retry tiers, poison-message policy, controlled replay |
| Multi-node MongoDB HA and production failover | Not implemented | Local replica set is single-node |
| Kubernetes/Nomad orchestration and autoscaling | Not implemented | Docker Compose is the local orchestrator |
| Payment gateway / UPI settlement | Not implemented | Payment method selection only; no real payment processing |

**Interview rule:** explain the architecture design freely, but distinguish what the code currently demonstrates from what you would add for production. This is stronger than claiming a feature is complete when it is only a design proposal.

## 15. Important distributed-systems trade-offs

1. **Availability vs consistency:** inventory must not be oversold, so reservation is validated against the Product Service database rather than a potentially stale cache.
2. **At-least-once vs exactly-once:** the outbox prevents lost database-to-broker events, but duplicates remain possible; idempotent consumers are required.
3. **Local transactions vs distributed transactions:** each service commits its own database transaction. Cross-service consistency is achieved with events and compensation rather than a global transaction.
4. **Synchronous vs asynchronous communication:** synchronous calls are used when the order flow needs an immediate reservation result; events update other services without blocking the request on every downstream consumer.
5. **Failure isolation vs immediate consistency:** circuit breakers protect healthy instances from repeated calls to a failing instance, while asynchronous events allow eventual propagation of references.

## 16. Further production-hardening work

- Add integration and fault-injection tests for the complete order workflow, concurrent stock reservations, broker outages, consumer crashes, and compensation failures.
- Add an authenticated operator workflow for inspecting and replaying DLQ messages.
- Add outbox age, retry count, queue depth, DLQ depth, reservation age, and compensation-failure alerts.
- Add distributed request correlation and verify trace context propagation across every service.
- Use multi-node MongoDB replica sets, durable backups, secrets management, TLS, resource limits, and deployment health policies.
- Add a persistent Saga coordinator if workflows grow beyond the current reservation/compensation sequence.
- Add payment-provider integration only if real payment processing is required.

---

## 17. Interview walkthrough

A concise way to explain the project:

> “I designed a supply-chain platform using independently deployable Node.js microservices. The API Gateway is the client entry point, while User, Supplier, Product, and Order services own separate data domains. REST and GraphQL handle synchronous requests, and RabbitMQ handles asynchronous domain events. Redis improves read performance, while MongoDB remains the source of truth.
>
> The most interesting distributed workflow is order creation. The Order Service requests inventory reservations from Product Service. Product Service uses an atomic conditional stock update and stores a reservation so duplicate requests do not decrement stock twice. The Order Service then persists the order and an outbox event in one local transaction. A dispatcher publishes that event to RabbitMQ with publisher confirms. If order persistence fails after reservation, the Order Service compensates by releasing the reservation. This is a Saga-style workflow because the two services have independent databases.
>
> I also use idempotency to handle client retries, dead-letter queues for failed event processing, and a circuit breaker around Product Service routing. The local MongoDB replica set is single-node, so I describe it as transaction-capable development infrastructure rather than high availability.”

For the implementation details and operational notes, see [Reliability Architecture](docs/reliability-architecture.md).

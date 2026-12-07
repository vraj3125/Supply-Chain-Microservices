# 📦 Supply Chain Management System  
### Using Microservices Architecture and Docker-Based Containerization

---

## 1. Project Title

**Supply Chain Management System Using Microservices Architecture and Docker-Based Containerization**

---

## 2. Project Statement

The objective of this project is to design and implement a **scalable, modular, and efficient Supply Chain Management System** that enables seamless interaction between suppliers and customers. The system uses a **microservices-based architecture** supported by **Docker containerization** to provide isolated and independently scalable services.

Core capabilities include:
- Secure user management  
- Product creation and browsing  
- Order processing  
- Caching for performance optimization  
- Health-aware product-instance routing with a circuit breaker  
- Asynchronous event handling for decoupled communication  

The project integrates modern system design principles such as **rate limiting**, **load balancing**, **database-per-service**, **event-driven messaging**, **JWT-based authentication**, **GraphQL**, and **Redis caching** to demonstrate service isolation, asynchronous communication, and failure handling.

---

## 3. Introduction

A supply chain system typically involves two primary stakeholders:
- **Suppliers** who create and manage products  
- **Customers** who browse and purchase products  

Traditional monolithic architectures often face challenges related to scalability, performance, and complex deployments. To overcome these limitations, this project adopts a **microservices architecture**, where each feature is implemented as an independent service.

Using **Docker Compose**, all services are containerized to ensure:
- Consistent execution environments  
- Easier deployment  
- Independent service scaling  

The system also integrates **Redis**, **RabbitMQ**, and **load balancing** to achieve high performance and responsiveness under variable workloads, while keeping operational limitations explicit.

---

## 4. System Overview

The Supply Chain Management System is built using a **microservices-based architecture** to ensure scalability, modularity, and maintainability. Each microservice is responsible for a specific domain and follows the **database-per-service** pattern.

All services are containerized using **Docker Compose**, allowing them to run in isolated environments while maintaining consistent behavior across deployments.

---

## 4.1 Microservices

### 4.1.1 Supplier Service

The **Supplier Service** handles all supplier-related operations:
- Supplier registration and login  
- Credential validation  
- JWT token generation for secure access  

After successful authentication, suppliers use the JWT token to perform product-related operations such as creating, updating, or deleting products.

All supplier data is stored in a dedicated **MongoDB database**, ensuring data isolation, improved security, and easier data management.

---

### 4.1.2 User Service

The **User Service** manages all customer-related operations:
- Customer registration  
- Login and authentication  
- JWT token generation  

Customers use the JWT token to browse products and manage orders securely. Customer data is stored in a separate **MongoDB database**, ensuring privacy, organization, and security.

---

### 4.1.3 Product Service (Two Instances)

The **Product Service** manages all product-related operations performed by suppliers.

Two instances of this service run simultaneously to achieve:
- **Horizontal scalability**  
- **Horizontal product-service instances and health-aware routing**  
- **Load balancing** via the API Gateway  

Supported operations include:
- Create product  
- Read/fetch product details  
- Update product  
- Delete product  

#### Performance Enhancements
- **Rate Limiting:**  
  Limits requests to **50 requests per 15 minutes** to prevent abuse.
- **Redis Caching:**  
  Frequently accessed product data is cached to reduce database load and improve response time.

All product data is stored in a dedicated **Product MongoDB database**.

---

### 4.1.4 Order Service

The **Order Service** manages customer orders, allowing customers to:
- Place new orders  
- Update existing orders  
- Delete orders  

This service supports:
- **REST API** for standard communication  
- **GraphQL API** for flexible and optimized data fetching  

Order data is stored in a separate **MongoDB database**, and **Redis caching** can be used to improve performance for frequently accessed orders.

---

## 4.2 Infrastructure Components

### 4.2.1 API Gateway
- Acts as a single entry point for all client requests  
- Routes requests to appropriate microservices  
- Load balances traffic between Product Service instances  

### 4.2.2 MongoDB
- Each microservice has its own MongoDB database  
- Ensures complete data isolation and independent scaling  

### 4.2.3 Redis Cache
- Integrated with Product Service and Order Service  
- Improves read performance  
- Reduces load on MongoDB  

### 4.2.4 RabbitMQ (Topic Exchange)
- Enables asynchronous communication  
- Supplier Service publishes events (e.g., registration updates)  
- Other services can consume events without tight coupling  

### 4.2.5 Docker Compose
- Orchestrates all services and infrastructure components  
- Provides consistent environments and simplified deployment  
- Enables modular scaling  

---

## 5. End-to-End System Process Flow

### 5.1 User Request Entry Through API Gateway
All requests enter through the API Gateway, which performs:
1. **Routing** to appropriate services  
2. **Load balancing** across Product Service instances  
3. **Basic validation or preprocessing**  

---

### 5.2 Authentication and Account Management

#### Supplier Registration & Login
- Supplier data stored in Supplier MongoDB  
- Credentials validated by Supplier Service  
- JWT token generated for secure access  

#### Customer Registration & Login
- Customer data stored in User MongoDB  
- JWT token generated for secure operations  

---

### 5.3 Supplier Workflow – Product Operations

- Requests routed through API Gateway  
- Load balanced between Product Service instances  
- Rate limiting applied  
- Redis cache checked before MongoDB access  

---

### 5.4 RabbitMQ Asynchronous Event Handling

- Supplier Service publishes events to RabbitMQ  
- Other services consume events for:
  - Notifications  
  - Background processing  
  - Audit logging  

This ensures loose coupling and scalability.

---

### 5.5 Customer Workflow – Browsing & Ordering

- Product browsing via Product Service  
- Orders managed through Order Service  
- JWT validation ensures secure access  
- Redis caching improves performance  

---

### 5.6 Docker Compose for Container Orchestration

All services run in isolated Docker containers, providing:
- Environment consistency  
- Fault isolation  
- Easy scaling and redeployment  

---

## 6. System Architecture Diagram

**Overall Microservices Architecture of the Supply Chain Management System**  
*(Diagram can be added here)*

---

## 7. Results and System Output

### 7.1 Functional Results
- Secure supplier and customer operations  
- Load-balanced product services  
- Effective rate limiting  
- Redis caching for faster responses  
- RabbitMQ-based asynchronous communication  

---

### 7.2 Performance Improvements
- Faster data access via Redis  
- Improved throughput with multiple Product Service instances  
- Stable execution through Docker containerization  

---

### 7.3 System Scalability
- Easy horizontal scaling of Product Service  
- Independent scaling of microservices  
- Future-ready event-driven architecture  

---

## 8. Conclusion

The Supply Chain Management System successfully demonstrates the implementation of a modern **microservices architecture** using **Docker-based containerization**. By dividing the system into independent services and integrating load balancing, rate limiting, JWT authentication, Redis caching, and RabbitMQ messaging, the project achieves high scalability, performance, and reliability.

The project demonstrates core microservice workflows and selected reliability patterns. The local MongoDB replica set is single-node and is not highly available; run the documented integration and failure tests before using this system in production.

---




## Reliability and observability

The reliability-focused implementation adds:
- Transactional Outbox for Order and Product Service writes, with publisher confirms, mandatory routing checks, and exponential retry.
- Idempotent order creation using the GraphQL `idempotencyKey`.
- Inventory reservation with atomic stock decrement, reservation-time pricing, and compensating release on failed order creation.
- Saga-style inventory release on order cancellation/deletion through RabbitMQ events.
- Durable dead-letter queues and safer consumer acknowledgements.
- API Gateway health-aware product routing with a circuit breaker.
- Prometheus metrics, Grafana dashboard provisioning, and OpenTelemetry traces exported through the Collector to Jaeger.

See [Reliability Architecture](docs/reliability-architecture.md) for local setup, required internal service token configuration, event-delivery semantics, operational limits, and observability URLs.

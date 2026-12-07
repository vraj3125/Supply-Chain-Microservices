
export const typeDefs = `#graphql
  type Customer {
    customerName: String!
    customerId: ID
    customerEmail: String!
    customerPhoneNumber: String!
  }

  type Delivery {
    address: String!
    distance: Float!
    deliveryfee: Float!
    deliveredOn: String
    paymentmethod: String!
    supplierId: ID
  }

  type OrderItem {
    productId: ID
    reservationId: String
    name: String!
    quantity: Int!
    supplierId: ID!
    price: Float!
  }

  type Order {
    id: ID!
    orderId: String!
    customer: Customer!
    delivery: Delivery!
    items: [OrderItem!]!
    subtotal: Float!
    totalprice: Float!
    status: String!
    deliveryStatus: String!
    createdAt: String
    updatedAt: String
  }

  input DeliveryInput {
    address: String!
    distance: Float!
    deliveryfee: Float!
    deliveredOn: String
    paymentmethod: String!
  }

  input OrderItemInput {
    productId: ID
    name: String!
    quantity: Int!
    supplierId: ID!
    price: Float!
  }

  input CreateOrderInput {
    idempotencyKey: String
    delivery: DeliveryInput!
    supplierId: ID!
    orderlist: [OrderItemInput!]!
    subtotal: Float!
    totalprice: Float!
    deliveryStatus: String!
    status: String!
  }

  input UpdateOrderInput {
    status: String
    deliveryStatus: String
  }

  type Query {
    orders: [Order!]!
    order(id: ID!): Order
  }

  type Mutation {
    createOrder(input: CreateOrderInput!): Order!
    updateOrder(orderId: ID!, input: UpdateOrderInput!): Order!
    deleteOrder(orderId: ID!, userId: ID!): Boolean!
  }
`;

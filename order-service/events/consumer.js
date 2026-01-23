import amqplib from "amqplib";
import { EVENT_TYPES } from "./eventTypes.js";

export const startConsumer = async (handlers) => {
  try {
    const conn = await amqplib.connect(process.env.RABBITMQ_URL);
    const ch = await conn.createChannel();

    // Global exchange for all services
    await ch.assertExchange("microservices", "topic", { durable: true });

    // Create queue per service
    const q = await ch.assertQueue(process.env.SERVICE_QUEUE, { durable: true });

    // Bind service queue to all events it cares about
    for (const event of handlers.keys()) {
      await ch.bindQueue(q.queue, "microservices", event);
    }

    console.log(`📥 Consumer started for ${process.env.SERVICE_QUEUE}`);

    ch.consume(q.queue, async (msg) => {
      if (!msg) return;

      const routingKey = msg.fields.routingKey;
      const content = JSON.parse(msg.content.toString());

      console.log("\n📥 EVENT RECEIVED");
      console.log("Routing Key:", routingKey);
      console.log("Payload:", content);

      const handler = handlers.get(routingKey);
      if (handler) {
        await handler(content);
      }

      ch.ack(msg);
    });
  } catch (err) {
    console.error("RabbitMQ Consumer Error:", err);
  }
};

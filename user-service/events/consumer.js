import amqplib from "amqplib";

// export const startConsumer = async (handlers) => {
//   try {
//     const conn = await amqplib.connect(process.env.RABBITMQ_URL);
//     const ch = await conn.createChannel();

//     // Global exchange for all services
//     await ch.assertExchange("microservices", "topic", { durable: true });

//     // Create queue per service
//     const q = await ch.assertQueue(process.env.SERVICE_QUEUE, { durable: true });

//     // Bind service queue to all events it cares about
//     for (const event of handlers.keys()) {
//       await ch.bindQueue(q.queue, "microservices", event);
//     }

//     console.log(`📥 Consumer started for ${process.env.SERVICE_QUEUE}`);

//     ch.consume(q.queue, async (msg) => {
//       if (!msg) return;

//       const routingKey = msg.fields.routingKey;
//       const content = JSON.parse(msg.content.toString());

//       console.log("\n📥 EVENT RECEIVED");
//       console.log("Routing Key:", routingKey);
//       console.log("Payload:", content);

//       const handler = handlers.get(routingKey);
//       if (handler) {
//         await handler(content);
//       }

//       ch.ack(msg);
//     });
//   } catch (err) {
//     console.error("RabbitMQ Consumer Error:", err);
//   }
// };

export const startConsumer = async (queueName, handlers) => {
  if (!(handlers instanceof Map)) {
    throw new Error("Handlers must be a Map. Example: new Map([[eventKey, handlerFn]])");
  }

  try {
    const conn = await amqplib.connect(process.env.RABBITMQ_URL);
    const ch = await conn.createChannel();

    await ch.assertExchange("microservices", "topic", { durable: true });

    const q = await ch.assertQueue(queueName, { durable: true });

    for (const event of handlers.keys()) {
      console.log("event in startConsumer:",event);
      await ch.bindQueue(q.queue, "microservices", event);
    }

    console.log(`📥 User-Service RabbitMQ Consumer Started → ${queueName}`);

    ch.consume(q.queue, async (msg) => {
      if (!msg) return;

      const routingKey = msg.fields.routingKey;
      const data = JSON.parse(msg.content.toString());

      console.log("📥 USER SERVICE RECEIVED →", routingKey, data);

      const handler = handlers.get(routingKey);
      if (handler) await handler(data);

      ch.ack(msg);
    });
  } catch (err) {
    console.error("User-Service Consumer Error:", err);
  }
};


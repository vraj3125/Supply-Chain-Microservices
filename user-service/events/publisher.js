import amqplib from "amqplib";

let channel = null;

export const getChannel = async () => {
  if (channel) return channel;

  const connection = await amqplib.connect(process.env.RABBITMQ_URL);
  channel = await connection.createChannel();

  // Single global exchange for all services
  await channel.assertExchange("microservices", "topic", { durable: true });
  return channel;
};

export const publishEvent = async (routingKey, payload) => {
  const ch = await getChannel();

  ch.publish(
    "microservices",
    routingKey,
    Buffer.from(JSON.stringify(payload)),
    { persistent: true }
  );

  console.log("\n📤 EVENT SENT");
  console.log("Routing Key:", routingKey);
  console.log("Payload:", payload);
};

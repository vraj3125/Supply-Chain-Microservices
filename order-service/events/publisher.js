import amqplib from "amqplib";
import { randomUUID } from "node:crypto";

const EXCHANGE = "microservices";
let connection;
let channel;
let connecting;
const returnedMessages = new Map();

export const getChannel = async () => {
  if (channel) return channel;
  if (connecting) return connecting;

  connecting = (async () => {
    const conn = await amqplib.connect(process.env.RABBITMQ_URL);
    const ch = await conn.createConfirmChannel();
    await ch.assertExchange(EXCHANGE, "topic", { durable: true });

    const reset = () => {
      if (connection === conn) {
        connection = undefined;
        channel = undefined;
      }
    };
    conn.on("error", (error) => console.error("RabbitMQ connection error:", error));
    conn.on("close", reset);
    ch.on("error", (error) => {
      console.error("RabbitMQ channel error:", error);
      reset();
    });
    ch.on("close", reset);
    ch.on("return", (message) => {
      const messageId = message.properties.messageId;
      if (messageId) returnedMessages.set(messageId, message.fields.replyText || "Message was unroutable");
    });

    connection = conn;
    channel = ch;
    return ch;
  })();

  try {
    return await connecting;
  } finally {
    connecting = undefined;
  }
};

export const publishEvent = async (routingKey, payload) => {
  if (!routingKey || typeof payload !== "object" || payload === null) {
    throw new Error("publishEvent requires a routing key and an event payload");
  }

  const ch = await getChannel();
  const body = Buffer.from(JSON.stringify(payload));
  const messageId = payload.eventId || randomUUID();

  // Publisher confirms ensure the broker accepted the persistent message
  // before the caller proceeds. The transactional outbox will close the
  // remaining database-commit/publish dual-write gap.
  ch.publish(EXCHANGE, routingKey, body, {
    persistent: true,
    contentType: "application/json",
    messageId,
    mandatory: true,
    timestamp: Date.now()
  });

  await ch.waitForConfirms();
  const returnedReason = returnedMessages.get(messageId);
  if (returnedReason) {
    returnedMessages.delete(messageId);
    throw new Error(`RabbitMQ did not route ${routingKey}: ${returnedReason}`);
  }
  console.log(`RabbitMQ event confirmed and routed: ${routingKey}`);
};

export const closePublisher = async () => {
  const activeChannel = channel;
  const activeConnection = connection;
  channel = undefined;
  connection = undefined;

  if (activeChannel) await activeChannel.close().catch(() => {});
  if (activeConnection) await activeConnection.close().catch(() => {});
};

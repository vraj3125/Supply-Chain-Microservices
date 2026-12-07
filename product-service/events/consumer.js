import amqplib from "amqplib";

const EXCHANGE = "microservices";
const DEAD_LETTER_EXCHANGE = "microservices.dead";

export const startConsumer = async (queueName, handlers) => {
  if (!(handlers instanceof Map) || !queueName) {
    throw new Error("Product Service consumer requires SERVICE_QUEUE and a handler Map");
  }
  const connection = await amqplib.connect(process.env.RABBITMQ_URL);
  try {
    const channel = await connection.createConfirmChannel();
    await channel.assertExchange(EXCHANGE, "topic", { durable: true });
    await channel.assertExchange(DEAD_LETTER_EXCHANGE, "direct", { durable: true });
    const queue = await channel.assertQueue(queueName, { durable: true });
    const deadLetterQueue = `${queueName}.dead`;
    await channel.assertQueue(deadLetterQueue, { durable: true });
    await channel.bindQueue(deadLetterQueue, DEAD_LETTER_EXCHANGE, deadLetterQueue);
    for (const routingKey of handlers.keys()) {
      await channel.bindQueue(queue.queue, EXCHANGE, routingKey);
    }
    await channel.prefetch(10);

    await channel.consume(queue.queue, async (message) => {
      if (!message) return;
      const routingKey = message.fields.routingKey;
      try {
        const payload = JSON.parse(message.content.toString());
        const handler = handlers.get(routingKey);
        if (!handler) throw new Error(`No handler registered for ${routingKey}`);
        await handler(payload);
        channel.ack(message);
      } catch (error) {
        try {
          channel.sendToQueue(deadLetterQueue, message.content, {
            persistent: true,
            contentType: message.properties.contentType || "application/json",
            correlationId: message.properties.correlationId,
            messageId: message.properties.messageId,
            headers: {
              ...(message.properties.headers || {}),
              originalRoutingKey: routingKey,
              failureReason: String(error?.message || error).slice(0, 500),
              failedAt: new Date().toISOString()
            }
          });
          await channel.waitForConfirms();
          channel.ack(message);
        } catch (publishError) {
          console.error("Product Service could not persist failed event to DLQ:", publishError);
          channel.nack(message, false, true);
        }
      }
    });
    connection.on("error", (error) => console.error("Product consumer connection error:", error));
    let reconnectTimer;
    let reconnectAttempts = 0;
    const scheduleReconnect = () => {
      if (reconnectTimer) return;
      const delay = Math.min(1_000 * (2 ** Math.min(reconnectAttempts, 5)), 30_000);
      reconnectAttempts += 1;
      reconnectTimer = setTimeout(async () => {
        reconnectTimer = undefined;
        try {
          await startConsumer(queueName, handlers);
          reconnectAttempts = 0;
        } catch (error) {
          console.error(`RabbitMQ consumer reconnect failed [${queueName}]:`, error);
          scheduleReconnect();
        }
      }, delay);
      reconnectTimer.unref?.();
    };
    connection.on("close", scheduleReconnect);
    channel.on("close", scheduleReconnect);

    return { connection, channel, queueName, deadLetterQueue };
  } catch (error) {
    await connection.close().catch(() => {});
    throw error;
  }
};

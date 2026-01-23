import amqplib from 'amqplib';

let channel = null;
export const getChannel = async () => {
  if (channel) return channel;
  const conn = await amqplib.connect(process.env.RABBITMQ_URL);
  channel = await conn.createChannel();
  await channel.assertExchange('products', 'topic', { durable: true });
  return channel;
};

export const publishProductCreated = async (payload) => {
  const ch = await getChannel();
  const routingKey = 'product.created';
  ch.publish('products', routingKey, Buffer.from(JSON.stringify(payload)), { persistent: true });
};

import amqplib from 'amqplib';
import { Supplier } from '../models/Supplier.js';

const startConsumer = async () => {
  try {
    const conn = await amqplib.connect(process.env.RABBITMQ_URL);
    const ch = await conn.createChannel();

    await ch.assertExchange('products', 'topic', { durable: true });

    const q = await ch.assertQueue('supplier-service.products', {
      durable: true
    });

    await ch.bindQueue(q.queue, 'products', 'product.*');

    ch.consume(q.queue, async (msg) => {
      if (!msg) return;

      try {
        const content = JSON.parse(msg.content.toString());

        console.log("MESSAGE in Queue: ",content);

        if (msg.fields.routingKey === 'product.created') {
          const { productId, supplierId } = content;

          await Supplier.findByIdAndUpdate(
            supplierId,
            { $addToSet: { products: productId } }
          );
        }

        ch.ack(msg);

      } catch (err) {
        console.error('Consumer Error:', err);
        ch.nack(msg, false, true); // requeue
      }
    });

    console.log("RabbitMQ Consumer Started (supplier-service)");

  } catch (err) {
    console.error("RabbitMQ Connection Failed:", err.message);
  }
};

export default startConsumer;

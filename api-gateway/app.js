import express from 'express';
import expressProxy from 'express-http-proxy';
import dotenv from 'dotenv';

const app = express();

dotenv.config();

const port = process.env.PORT || 3000;

app.use('/user',expressProxy(`${process.env.USER_SERVICE}`));
app.use('/supplier',expressProxy(`${process.env.SUPPLIER_SERVICE}`));
// app.use('/product',expressProxy(`${process.env.PRODUCT_SERVICE}`));
app.use('/order',expressProxy(`${process.env.ORDER_SERVICE}`));

const productServiceInstances = [
  "http://product-service-1:3003",
  "http://product-service-2:3003",
];

let current = 0;

app.use("/product", (req, res, next) => {
  const target = productServiceInstances[current];

  console.log(`Load Balancer → Forwarding to: ${target}`);

  current = (current + 1) % productServiceInstances.length;

  return expressProxy(target)(req, res, next);
});


app.listen(port,()=>{
    console.log(`API-Gateway is listening on port ${port}`);
})
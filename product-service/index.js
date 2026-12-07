import express from 'express';
import dotenv from 'dotenv';
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import productRoutes from './routes/productRoutes.js';
import { cloudinaryConnect } from './config/cloudinary.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3003;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/', productRoutes);

// Ensure MongoDB is ready before exposing the service.
await connect();
cloudinaryConnect();

app.listen(port, () => {
  console.log(`Product Service is listening on port ${port}.`);
});

import express from 'express'
import dotenv from 'dotenv'
import { connect } from './config/database.js';
import cookieParser from 'cookie-parser';
import userRoutes from './routes/UserRoute.js';
import { startConsumer } from "./events/consumer.js";
import { EVENT_TYPES } from "./events/eventTypes.js";
import { handleOrderCreated, handleOrderDeleted } from "./events/orderHandlers.js";

dotenv.config()

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(cookieParser());

connect();

startConsumer(
  `${process.env.SERVICE_QUEUE}`,
  new Map([
    [EVENT_TYPES.ORDER_CREATED, handleOrderCreated],
    [EVENT_TYPES.ORDER_DELETED, handleOrderDeleted]
  ])
);

app.use('/',userRoutes); 

app.listen(port,()=>{
    console.log(`User Service is listening on port ${port}.`);
})
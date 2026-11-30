import mongoose from 'mongoose';
import { env } from './env.js';

async function connectDatabase() {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is required before starting the API.');
  }

  await mongoose.connect(env.mongoUri);
  console.log('Connected to MongoDB.');
}

export default connectDatabase;

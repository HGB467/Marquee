import mongoose from 'mongoose';
import { env } from './env.js';

export async function initDb() {
  await mongoose.connect(env.mongoUri);
  console.log('Connected to MongoDB');
}

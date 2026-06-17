import mongoose from 'mongoose';
import { env } from '../config/env.js';

/**
 * Connect to MongoDB via Mongoose. Called once at boot; the process exits if
 * the initial connection fails so we never serve traffic without persistence.
 */
export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => console.log('✅ MongoDB connected'));
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('⚠️  MongoDB disconnected'));

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10_000,
    });
  } catch (err) {
    console.error('❌ Failed to connect to MongoDB:', (err as Error).message);
    process.exit(1);
  }
}

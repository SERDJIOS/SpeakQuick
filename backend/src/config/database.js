import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);
mongoose.set('bufferCommands', false);

export async function connectDatabase() {
  if (!env.mongoUri) {
    console.warn('MONGODB_URI is not set. API started without a database connection.');
    return null;
  }

  try {
    const connection = await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 8000,
    });

    console.log(`MongoDB connected: ${connection.connection.host}`);
    return connection;
  } catch (error) {
    if (env.isProduction) {
      throw error;
    }

    console.warn('MongoDB connection failed. API started in local-only mode.');
    console.warn(error.message);
    return null;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];

  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
  };
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

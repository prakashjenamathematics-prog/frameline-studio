import mongoose from 'mongoose';
import { env } from './env';

export interface DatabaseConnectionResult {
  connected: boolean;
  uri: string;
  databaseName?: string;
}

export async function connectDatabase(uri = env.mongodbUri): Promise<DatabaseConnectionResult> {
  if (mongoose.connection.readyState === 1) {
    return {
      connected: true,
      uri,
      databaseName: mongoose.connection.name,
    };
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    autoIndex: env.nodeEnv !== 'production',
  });

  return {
    connected: true,
    uri,
    databaseName: mongoose.connection.name,
  };
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

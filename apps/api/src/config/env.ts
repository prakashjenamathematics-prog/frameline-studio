import dotenv from 'dotenv';

dotenv.config();

export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  queueDriver: 'memory' | 'bullmq';
  redisUrl?: string;
  storageDir: string;
  ffmpegPath: string;
  aiMode: 'mock' | 'live';
  aiLlmProvider: string;
  aiVideoProvider: string;
  aiTtsProvider: string;
}

export const env: AppEnv = {
  nodeEnv: (process.env.NODE_ENV as AppEnv['nodeEnv']) || 'development',
  port: Number.parseInt(process.env.PORT ?? '4000', 10),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:8081')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/frameline_studio',
  jwtSecret: process.env.JWT_SECRET ?? 'frameline-dev-jwt-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  queueDriver: process.env.QUEUE_DRIVER === 'bullmq' ? 'bullmq' : 'memory',
  redisUrl: process.env.REDIS_URL || undefined,
  storageDir: process.env.STORAGE_DIR ?? './storage',
  ffmpegPath: process.env.FFMPEG_PATH ?? 'ffmpeg',
  aiMode: process.env.AI_MODE === 'live' ? 'live' : 'mock',
  aiLlmProvider: process.env.AI_LLM_PROVIDER ?? 'mock',
  aiVideoProvider: process.env.AI_VIDEO_PROVIDER ?? 'mock',
  aiTtsProvider: process.env.AI_TTS_PROVIDER ?? 'mock',
};

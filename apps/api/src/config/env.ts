import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

// Load workspace-local .env and monorepo root .env if present
for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
  }
}

export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  publicApiUrl: string;
  frontendUrl: string;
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
  oauth: {
    googleClientId?: string;
    googleClientSecret?: string;
    facebookAppId?: string;
    facebookAppSecret?: string;
    telegramBotToken?: string;
    telegramBotUsername?: string;
    appleClientId?: string;
    appleClientSecret?: string;
  };
}

export const env: AppEnv = {
  nodeEnv: (process.env.NODE_ENV as AppEnv['nodeEnv']) || 'development',
  port: Number.parseInt(process.env.PORT ?? '4000', 10),
  publicApiUrl: (process.env.PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, ''),
  frontendUrl: (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, ''),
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
  oauth: {
    googleClientId: process.env.GOOGLE_CLIENT_ID || undefined,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || undefined,
    facebookAppId: process.env.FACEBOOK_APP_ID || undefined,
    facebookAppSecret: process.env.FACEBOOK_APP_SECRET || undefined,
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || undefined,
    telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME || undefined,
    appleClientId: process.env.APPLE_CLIENT_ID || undefined,
    appleClientSecret: process.env.APPLE_CLIENT_SECRET || undefined,
  },
};

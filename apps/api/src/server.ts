import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { configureDataStore } from './repositories/store';
import { ensureStorageSubdir, isFfmpegAvailable } from './services/ai/mediaHelpers';

async function bootstrap(): Promise<void> {
  await ensureStorageSubdir('scenes');
  await ensureStorageSubdir('audio');
  await ensureStorageSubdir('exports');

  let dbConnected = false;
  try {
    const result = await connectDatabase(env.mongodbUri);
    dbConnected = result.connected;
    console.log(`[FrameLine API] Connected to MongoDB (${result.databaseName ?? 'default'})`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'connection refused';
    console.warn(
      `[FrameLine API] MongoDB unreachable (${reason}). Starting with automatic In-Memory fallback store for local dev.`
    );
  }

  const store = configureDataStore(!dbConnected);
  const ffmpegOk = await isFfmpegAvailable();
  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(
      `[FrameLine API] Listening on http://localhost:${env.port} | DB: ${store.mode} | AI: ${env.aiMode} | FFmpeg: ${
        ffmpegOk ? 'available' : 'unavailable'
      }`
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase().catch(() => undefined);
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void bootstrap();

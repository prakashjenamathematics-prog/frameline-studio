import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import apiRouter from './routes';
import { getStorageRoot } from './services/ai/mediaHelpers';

export function createApp(): Express {
  const app = express();

  app.use(
    helmet({
      // Allow Web (localhost:5173) and Mobile (Expo) to embed /storage/*.mp4, *.wav, *.svg assets
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (
          env.nodeEnv !== 'production' ||
          env.corsOrigins.includes(origin) ||
          env.corsOrigins.includes('*')
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin ${origin} not allowed`));
      },
      credentials: true,
    })
  );

  // Support large 20-minute multi-track project payloads & media uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Serve generated scenes, voiceovers, thumbnails, subtitles, and exported MP4s
  app.use(
    '/storage',
    express.static(getStorageRoot(), {
      acceptRanges: true,
      maxAge: '1h',
    })
  );

  app.use('/api', apiRouter);

  // Serve built React Web Studio in single-container production deployments (e.g. Render)
  const webDistDir = path.resolve(process.cwd(), '../web/dist');
  const rootWebDistDir = path.resolve(process.cwd(), 'apps/web/dist');
  const staticWebDir = fs.existsSync(webDistDir)
    ? webDistDir
    : fs.existsSync(rootWebDistDir)
    ? rootWebDistDir
    : null;

  if (staticWebDir) {
    app.use(express.static(staticWebDir));
    app.get(/^(?!\/(api|storage)(\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(staticWebDir, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

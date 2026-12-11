import { MAX_VIDEO_DURATION_SEC, PLATFORM_CAPABILITY_MATRIX } from '@frameline/shared';
import { Router } from 'express';
import { env } from '../config/env';
import { getStore } from '../repositories/store';
import { isFfmpegAvailable } from '../services/ai/mediaHelpers';
import authRoutes from './auth.routes';
import brandKitsRoutes from './brandKits.routes';
import charactersRoutes from './characters.routes';
import jobsRoutes from './jobs.routes';
import mediaRoutes from './media.routes';
import projectsRoutes from './projects.routes';
import templatesRoutes from './templates.routes';

const router = Router();

router.get('/health', async (_req, res) => {
  const ffmpegAvailable = await isFfmpegAvailable();
  res.json({
    success: true,
    data: {
      service: 'FrameLine Studio API',
      status: 'ok',
      databaseMode: getStore().mode,
      aiMode: env.aiMode,
      queueDriver: env.queueDriver,
      ffmpegAvailable,
      maxVideoDurationSec: MAX_VIDEO_DURATION_SEC,
      platformFeaturesCount: PLATFORM_CAPABILITY_MATRIX.reduce(
        (sum, item) => sum + item.features.length,
        0
      ),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/projects', projectsRoutes);
router.use('/characters', charactersRoutes);
router.use('/brand-kits', brandKitsRoutes);
router.use('/media', mediaRoutes);
router.use('/jobs', jobsRoutes);
router.use('/templates', templatesRoutes);

export default router;

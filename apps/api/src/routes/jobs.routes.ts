import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';
import { jobQueue } from '../services/queue/jobQueue';

const router = Router();

router.use(requireAuth);

router.get(
  '/:jobId',
  asyncHandler(async (req, res) => {
    const job = await getStore().getJobById(String(req.params.jobId));
    if (!job || job.userId !== req.auth!.userId) {
      throw new AppError('Job not found.', 404, 'JOB_NOT_FOUND');
    }
    res.json({ success: true, data: job });
  })
);

router.post(
  '/:jobId/cancel',
  asyncHandler(async (req, res) => {
    const job = await getStore().getJobById(String(req.params.jobId));
    if (!job || job.userId !== req.auth!.userId) {
      throw new AppError('Job not found.', 404, 'JOB_NOT_FOUND');
    }
    const cancelled = await jobQueue.cancel(job.id);
    res.json({ success: true, data: cancelled });
  })
);

export default router;

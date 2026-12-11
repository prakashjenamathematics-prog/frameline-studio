import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';
import { ensureStorageSubdir } from '../services/ai/mediaHelpers';

const router = Router();

const createMediaSchema = z.object({
  projectId: z.string().trim().optional(),
  type: z.enum(['video', 'image', 'audio', 'lut', 'font']),
  name: z.string().trim().min(1).max(200),
  url: z.string().trim().min(1),
  thumbnailUrl: z.string().trim().optional(),
  mimeType: z.string().trim().default('application/octet-stream'),
  sizeBytes: z.number().min(0).default(0),
  durationSec: z.number().min(0).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
  waveformPeaks: z.array(z.number().min(0).max(1)).optional(),
  beatMarkers: z.array(z.number().min(0)).optional(),
  source: z.enum(['upload', 'ai_generated', 'stock', 'brand_kit']).default('upload'),
  tags: z.array(z.string().trim().max(32)).default([]),
});

const uploadMediaSchema = z.object({
  projectId: z.string().trim().optional(),
  type: z.enum(['video', 'image', 'audio', 'lut', 'font']),
  name: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1),
  dataBase64: z.string().min(4),
  durationSec: z.number().min(0).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : undefined;
    const assets = await getStore().listMediaAssets(req.auth!.userId, projectId);
    res.json({ success: true, data: assets });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createMediaSchema.parse(req.body);
    const asset = await getStore().createMediaAsset(req.auth!.userId, input);
    res.status(201).json({ success: true, data: asset });
  })
);

/**
 * Direct device file upload (photos, PNG graphics, videos, audio tracks) saved to /storage/uploads/
 */
router.post(
  '/upload',
  asyncHandler(async (req, res) => {
    const input = uploadMediaSchema.parse(req.body);
    const userId = req.auth!.userId;
    const cleanBase64 = input.dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length === 0) {
      throw new AppError('Uploaded file was empty.', 400, 'EMPTY_UPLOAD');
    }

    const safeExt = path.extname(input.name).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const fileName = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}${safeExt}`;
    const uploadDir = await ensureStorageSubdir('uploads', userId);
    const destPath = path.join(uploadDir, fileName);
    await fs.writeFile(destPath, buffer);

    const publicUrl = `/storage/uploads/${userId}/${fileName}`;
    const asset = await getStore().createMediaAsset(userId, {
      projectId: input.projectId,
      type: input.type,
      name: input.name,
      url: publicUrl,
      thumbnailUrl: input.type === 'image' ? publicUrl : undefined,
      mimeType: input.mimeType,
      sizeBytes: buffer.length,
      durationSec: input.durationSec ?? (input.type === 'image' ? 5 : undefined),
      width: input.width,
      height: input.height,
      source: 'upload',
      tags: ['uploaded'],
    });

    res.status(201).json({ success: true, data: asset });
  })
);

router.delete(
  '/:assetId',
  asyncHandler(async (req, res) => {
    const deleted = await getStore().deleteMediaAsset(req.auth!.userId, String(req.params.assetId));
    if (!deleted) throw new AppError('Media asset not found.', 404, 'MEDIA_NOT_FOUND');
    res.json({ success: true, data: { deleted: true } });
  })
);

export default router;

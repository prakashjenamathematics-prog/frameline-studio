import type { LanguageCode } from '@frameline/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';

const router = Router();

const referenceImageSchema = z.object({
  url: z.string().trim().min(1),
  angle: z.enum(['front', 'profile', 'three_quarter', 'full_body', 'expression']).default('front'),
  caption: z.string().max(160).optional(),
});

const createCharacterSchema = z.object({
  name: z.string().trim().min(1, 'Character name is required').max(80),
  handle: z.string().trim().max(32).optional(),
  descriptionPrompt: z.string().trim().min(5, 'Physical description prompt is required').max(2000),
  wardrobePrompt: z.string().trim().max(800).optional(),
  stylePrompt: z.string().trim().max(800).optional(),
  negativePrompt: z.string().trim().max(800).optional(),
  visualSeed: z.number().int().min(0).max(2147483647).optional(),
  referenceImageUrl: z.string().trim().optional(),
  referenceImages: z.array(referenceImageSchema).optional(),
  voiceId: z.string().trim().min(1).default('fl_en_us_alex'),
  voiceLanguage: z.string().trim().min(2).max(5).default('en'),
  voiceAccent: z.string().trim().optional(),
  voiceSpeed: z.number().min(0.5).max(2.0).optional(),
  voicePitch: z.number().min(-12).max(12).optional(),
  tags: z.array(z.string().trim().max(32)).optional(),
});

const updateCharacterSchema = createCharacterSchema.partial();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const characters = await store.listCharacters(req.auth!.userId);
    res.json({ success: true, data: characters });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createCharacterSchema.parse(req.body);
    const store = getStore();
    const character = await store.createCharacter(req.auth!.userId, {
      name: input.name,
      handle: input.handle ?? input.name,
      descriptionPrompt: input.descriptionPrompt,
      wardrobePrompt: input.wardrobePrompt,
      stylePrompt: input.stylePrompt,
      negativePrompt: input.negativePrompt,
      visualSeed: input.visualSeed ?? Math.floor(100000 + Math.random() * 899999),
      referenceImageUrl: input.referenceImageUrl,
      referenceImages: input.referenceImages ?? [],
      voiceId: input.voiceId,
      voiceLanguage: input.voiceLanguage as LanguageCode,
      voiceAccent: input.voiceAccent,
      voiceSpeed: input.voiceSpeed ?? 1.0,
      voicePitch: input.voicePitch ?? 0,
      tags: input.tags ?? [],
    });
    res.status(201).json({ success: true, data: character });
  })
);

router.patch(
  '/:characterId',
  asyncHandler(async (req, res) => {
    const patch = updateCharacterSchema.parse(req.body);
    const store = getStore();
    const updated = await store.updateCharacter(
      req.auth!.userId,
      String(req.params.characterId),
      patch as never
    );
    if (!updated) throw new AppError('Character not found.', 404, 'CHARACTER_NOT_FOUND');
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/:characterId',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const deleted = await store.deleteCharacter(req.auth!.userId, String(req.params.characterId));
    if (!deleted) throw new AppError('Character not found.', 404, 'CHARACTER_NOT_FOUND');
    res.json({ success: true, data: { deleted: true } });
  })
);

export default router;

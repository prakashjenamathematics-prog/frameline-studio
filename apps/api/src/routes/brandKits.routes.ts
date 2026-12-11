import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';

const router = Router();

const brandKitSchema = z.object({
  name: z.string().trim().min(1, 'Brand Kit name is required').max(80),
  primaryColor: z.string().trim().optional(),
  secondaryColor: z.string().trim().optional(),
  backgroundColor: z.string().trim().optional(),
  textColor: z.string().trim().optional(),
  headingFont: z.string().trim().optional(),
  bodyFont: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  watermarkOpacity: z.number().min(0).max(1).optional(),
  watermarkPosition: z
    .enum(['top_left', 'top_right', 'bottom_left', 'bottom_right'])
    .optional(),
  defaultCaptionStyle: z
    .enum([
      'minimal_studio',
      'karaoke_highlight',
      'broadcast_lower_third',
      'bold_pop',
      'clean_box',
      'subtitle_bar',
    ])
    .optional(),
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const kits = await getStore().listBrandKits(req.auth!.userId);
    res.json({ success: true, data: kits });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = brandKitSchema.parse(req.body);
    const created = await getStore().createBrandKit(req.auth!.userId, input);
    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/:brandKitId',
  asyncHandler(async (req, res) => {
    const patch = brandKitSchema.partial().parse(req.body);
    const updated = await getStore().updateBrandKit(
      req.auth!.userId,
      String(req.params.brandKitId),
      patch
    );
    if (!updated) throw new AppError('Brand Kit not found.', 404, 'BRAND_KIT_NOT_FOUND');
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/:brandKitId',
  asyncHandler(async (req, res) => {
    const deleted = await getStore().deleteBrandKit(
      req.auth!.userId,
      String(req.params.brandKitId)
    );
    if (!deleted) throw new AppError('Brand Kit not found.', 404, 'BRAND_KIT_NOT_FOUND');
    res.json({ success: true, data: { deleted: true } });
  })
);

export default router;

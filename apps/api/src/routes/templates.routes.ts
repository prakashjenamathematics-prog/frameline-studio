import {
  ASPECT_RATIO_PRESETS,
  CAPTION_STYLE_PRESETS,
  LUT_PRESETS,
  PLATFORM_CAPABILITY_MATRIX,
  PROJECT_TEMPLATES,
  SPEED_CURVE_PRESETS,
  SUPPORTED_LANGUAGES,
  TRANSITION_PRESETS,
} from '@frameline/shared';
import { Router } from 'express';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    success: true,
    data: PROJECT_TEMPLATES,
  });
});

router.get('/catalog', (_req, res) => {
  res.json({
    success: true,
    data: {
      templates: PROJECT_TEMPLATES,
      languages: SUPPORTED_LANGUAGES,
      aspectRatios: ASPECT_RATIO_PRESETS,
      luts: LUT_PRESETS,
      speedCurves: SPEED_CURVE_PRESETS,
      captionStyles: CAPTION_STYLE_PRESETS,
      transitions: TRANSITION_PRESETS,
      capabilities: PLATFORM_CAPABILITY_MATRIX,
    },
  });
});

export default router;

import type {
  AspectRatio,
  ExportResolution,
  LanguageOption,
  ResolutionDimensions,
  SafeZoneMargins,
} from '../types/common';
import type { ProjectTemplate } from '../types/project';
import type {
  ColorGradeConfig,
  SpeedCurvePoint,
  SpeedCurvePreset,
  TransitionType,
} from '../types/timeline';
import type { CaptionStyleId } from '../types/user';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    rtl: false,
    defaultWpm: 142,
    accents: [
      { id: 'en-US-studio', label: 'US Neutral Studio', voiceId: 'fl_en_us_alex', gender: 'neutral' },
      { id: 'en-GB-narrator', label: 'UK Documentary', voiceId: 'fl_en_gb_claire', gender: 'female' },
      { id: 'en-IN-clear', label: 'Indian English', voiceId: 'fl_en_in_rohan', gender: 'male' },
    ],
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    rtl: false,
    defaultWpm: 135,
    accents: [
      { id: 'hi-IN-standard', label: 'Standard Hindi', voiceId: 'fl_hi_in_ananya', gender: 'female' },
      { id: 'hi-IN-narrator', label: 'Documentary Male', voiceId: 'fl_hi_in_kabir', gender: 'male' },
    ],
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    rtl: false,
    defaultWpm: 130,
    accents: [
      { id: 'or-IN-coastal', label: 'Standard Odia', voiceId: 'fl_or_in_subham', gender: 'male' },
      { id: 'or-IN-narrator', label: 'Warm Narrator', voiceId: 'fl_or_in_meera', gender: 'female' },
    ],
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    rtl: false,
    defaultWpm: 148,
    accents: [
      { id: 'es-ES-castilian', label: 'Spain', voiceId: 'fl_es_es_mateo', gender: 'male' },
      { id: 'es-MX-latam', label: 'Latin America', voiceId: 'fl_es_mx_sofia', gender: 'female' },
    ],
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    rtl: false,
    defaultWpm: 140,
    accents: [
      { id: 'fr-FR-paris', label: 'Standard French', voiceId: 'fl_fr_fr_camille', gender: 'female' },
      { id: 'fr-CA-quebec', label: 'Canadian French', voiceId: 'fl_fr_ca_lucas', gender: 'male' },
    ],
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    rtl: false,
    defaultWpm: 130,
    accents: [
      { id: 'ja-JP-tokyo', label: 'Tokyo Standard', voiceId: 'fl_ja_jp_haruka', gender: 'female' },
      { id: 'ja-JP-narrator', label: 'Documentary Male', voiceId: 'fl_ja_jp_kenji', gender: 'male' },
    ],
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    rtl: false,
    defaultWpm: 135,
    accents: [
      { id: 'de-DE-standard', label: 'Standard German', voiceId: 'fl_de_de_jonas', gender: 'male' },
    ],
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    rtl: false,
    defaultWpm: 145,
    accents: [
      { id: 'pt-BR-studio', label: 'Brazilian Portuguese', voiceId: 'fl_pt_br_lara', gender: 'female' },
    ],
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    rtl: true,
    defaultWpm: 128,
    accents: [
      { id: 'ar-MSA-broadcast', label: 'Modern Standard Arabic', voiceId: 'fl_ar_msa_tariq', gender: 'male' },
    ],
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    rtl: false,
    defaultWpm: 132,
    accents: [
      { id: 'ko-KR-seoul', label: 'Seoul Standard', voiceId: 'fl_ko_kr_jiyeon', gender: 'female' },
    ],
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    rtl: false,
    defaultWpm: 132,
    accents: [
      { id: 'bn-IN-narrator', label: 'Standard Bengali', voiceId: 'fl_bn_in_arjun', gender: 'male' },
    ],
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    rtl: false,
    defaultWpm: 130,
    accents: [
      { id: 'ta-IN-standard', label: 'Standard Tamil', voiceId: 'fl_ta_in_kavya', gender: 'female' },
    ],
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    rtl: false,
    defaultWpm: 130,
    accents: [
      { id: 'te-IN-standard', label: 'Standard Telugu', voiceId: 'fl_te_in_vikram', gender: 'male' },
    ],
  },
  {
    code: 'zh',
    name: 'Mandarin Chinese',
    nativeName: '中文',
    rtl: false,
    defaultWpm: 135,
    accents: [
      { id: 'zh-CN-standard', label: 'Putonghua Studio', voiceId: 'fl_zh_cn_lin', gender: 'female' },
    ],
  },
];

export const ASPECT_RATIO_PRESETS: Record<
  AspectRatio,
  {
    label: string;
    platformHint: string;
    ratio: number;
    safeZones: SafeZoneMargins;
    dimensions: Record<ExportResolution, ResolutionDimensions>;
  }
> = {
  '16:9': {
    label: 'Widescreen (16:9)',
    platformHint: 'YouTube, Desktop, TV',
    ratio: 16 / 9,
    safeZones: { topPct: 5, bottomPct: 10, leftPct: 5, rightPct: 5 },
    dimensions: {
      '720p': { width: 1280, height: 720 },
      '1080p': { width: 1920, height: 1080 },
      '2k': { width: 2560, height: 1440 },
      '4k': { width: 3840, height: 2160 },
    },
  },
  '9:16': {
    label: 'Vertical (9:16)',
    platformHint: 'Reels, Shorts, TikTok',
    ratio: 9 / 16,
    safeZones: { topPct: 12, bottomPct: 20, leftPct: 6, rightPct: 14 },
    dimensions: {
      '720p': { width: 720, height: 1280 },
      '1080p': { width: 1080, height: 1920 },
      '2k': { width: 1440, height: 2560 },
      '4k': { width: 2160, height: 3840 },
    },
  },
  '1:1': {
    label: 'Square (1:1)',
    platformHint: 'Instagram Feed, LinkedIn',
    ratio: 1,
    safeZones: { topPct: 6, bottomPct: 12, leftPct: 6, rightPct: 6 },
    dimensions: {
      '720p': { width: 720, height: 720 },
      '1080p': { width: 1080, height: 1080 },
      '2k': { width: 1440, height: 1440 },
      '4k': { width: 2160, height: 2160 },
    },
  },
  '4:5': {
    label: 'Portrait Feed (4:5)',
    platformHint: 'Instagram & Meta Feed',
    ratio: 4 / 5,
    safeZones: { topPct: 6, bottomPct: 14, leftPct: 6, rightPct: 6 },
    dimensions: {
      '720p': { width: 720, height: 900 },
      '1080p': { width: 1080, height: 1350 },
      '2k': { width: 1440, height: 1800 },
      '4k': { width: 2160, height: 2700 },
    },
  },
  '21:9': {
    label: 'CinemaScope (21:9)',
    platformHint: 'Film & Ultra-Wide',
    ratio: 21 / 9,
    safeZones: { topPct: 5, bottomPct: 8, leftPct: 5, rightPct: 5 },
    dimensions: {
      '720p': { width: 1680, height: 720 },
      '1080p': { width: 2520, height: 1080 },
      '2k': { width: 3360, height: 1440 },
      '4k': { width: 5040, height: 2160 },
    },
  },
};

/** VN & CapCut inspired speed ramping presets */
export const SPEED_CURVE_PRESETS: Record<
  SpeedCurvePreset,
  { label: string; description: string; points: SpeedCurvePoint[] }
> = {
  none: {
    label: 'Normal',
    description: 'Constant 1.0x playback',
    points: [
      { position: 0, speed: 1 },
      { position: 1, speed: 1 },
    ],
  },
  montage: {
    label: 'Montage',
    description: 'Slow entry, snappy mid-burst, smooth finish',
    points: [
      { position: 0, speed: 0.6 },
      { position: 0.25, speed: 0.5 },
      { position: 0.5, speed: 2.6 },
      { position: 0.75, speed: 0.7 },
      { position: 1, speed: 1.0 },
    ],
  },
  hero: {
    label: 'Hero',
    description: 'Fast ramp into dramatic slow-motion centerpiece',
    points: [
      { position: 0, speed: 2.2 },
      { position: 0.35, speed: 0.4 },
      { position: 0.65, speed: 0.4 },
      { position: 1, speed: 2.0 },
    ],
  },
  bullet: {
    label: 'Bullet',
    description: 'Quick burst into sharp slow-down hold',
    points: [
      { position: 0, speed: 3.0 },
      { position: 0.3, speed: 0.5 },
      { position: 0.85, speed: 0.5 },
      { position: 1, speed: 1.8 },
    ],
  },
  jump_cut: {
    label: 'Jump Cut',
    description: 'Rhythmic fast-slow beats for product reels',
    points: [
      { position: 0, speed: 2.0 },
      { position: 0.25, speed: 0.6 },
      { position: 0.5, speed: 2.4 },
      { position: 0.75, speed: 0.6 },
      { position: 1, speed: 1.5 },
    ],
  },
  flash_in: {
    label: 'Flash In',
    description: 'Accelerated entrance settling to normal speed',
    points: [
      { position: 0, speed: 3.5 },
      { position: 0.3, speed: 1.0 },
      { position: 1, speed: 1.0 },
    ],
  },
  flash_out: {
    label: 'Flash Out',
    description: 'Normal speed accelerating cleanly into cut',
    points: [
      { position: 0, speed: 1.0 },
      { position: 0.7, speed: 1.0 },
      { position: 1, speed: 3.5 },
    ],
  },
  custom: {
    label: 'Custom Curve',
    description: 'Editable multi-node speed curve',
    points: [
      { position: 0, speed: 1.0 },
      { position: 0.5, speed: 1.0 },
      { position: 1, speed: 1.0 },
    ],
  },
};

export interface LutPreset {
  id: string;
  name: string;
  category: 'neutral' | 'cinema' | 'documentary' | 'monochrome';
  grade: Omit<ColorGradeConfig, 'lutId' | 'lutIntensity'>;
}

/** VN & DaVinci Resolve inspired matte color grading presets */
export const LUT_PRESETS: LutPreset[] = [
  {
    id: 'studio_neutral',
    name: 'Studio Neutral',
    category: 'neutral',
    grade: {
      exposure: 0,
      contrast: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      highlights: 0,
      shadows: 0,
      vignette: 0,
      sharpen: 5,
    },
  },
  {
    id: 'cinema_warm',
    name: 'Cinema Warm',
    category: 'cinema',
    grade: {
      exposure: 4,
      contrast: 14,
      saturation: -6,
      temperature: 14,
      tint: 2,
      highlights: -10,
      shadows: 8,
      vignette: 18,
      sharpen: 10,
    },
  },
  {
    id: 'documentary_matte',
    name: 'Documentary Matte',
    category: 'documentary',
    grade: {
      exposure: 0,
      contrast: 8,
      saturation: -16,
      temperature: -4,
      tint: 0,
      highlights: -12,
      shadows: 12,
      vignette: 12,
      sharpen: 8,
    },
  },
  {
    id: 'cool_slate',
    name: 'Cool Slate',
    category: 'cinema',
    grade: {
      exposure: -2,
      contrast: 16,
      saturation: -12,
      temperature: -16,
      tint: -2,
      highlights: -6,
      shadows: -4,
      vignette: 20,
      sharpen: 12,
    },
  },
  {
    id: 'golden_hour',
    name: 'Golden Hour',
    category: 'cinema',
    grade: {
      exposure: 6,
      contrast: 10,
      saturation: 12,
      temperature: 22,
      tint: 4,
      highlights: -8,
      shadows: 10,
      vignette: 14,
      sharpen: 6,
    },
  },
  {
    id: 'monochrome_film',
    name: 'Monochrome Film',
    category: 'monochrome',
    grade: {
      exposure: 2,
      contrast: 26,
      saturation: -100,
      temperature: 0,
      tint: 0,
      highlights: -8,
      shadows: -6,
      vignette: 24,
      sharpen: 16,
    },
  },
];

export const CAPTION_STYLE_PRESETS: Record<
  CaptionStyleId,
  {
    label: string;
    fontFamily: string;
    fontSize: number;
    fontWeight: 500 | 600 | 700 | 800;
    color: string;
    backgroundColor: string;
    highlightColor: string;
    borderRadius: number;
  }
> = {
  minimal_studio: {
    label: 'Minimal Studio',
    fontFamily: 'Inter',
    fontSize: 36,
    fontWeight: 600,
    color: '#F4F4F5',
    backgroundColor: 'rgba(18, 18, 20, 0.78)',
    highlightColor: '#2563EB',
    borderRadius: 8,
  },
  karaoke_highlight: {
    label: 'Word Highlight',
    fontFamily: 'Inter',
    fontSize: 44,
    fontWeight: 800,
    color: '#FFFFFF',
    backgroundColor: 'rgba(18, 18, 20, 0.65)',
    highlightColor: '#F59E0B',
    borderRadius: 10,
  },
  broadcast_lower_third: {
    label: 'Broadcast Lower Third',
    fontFamily: 'Inter',
    fontSize: 32,
    fontWeight: 600,
    color: '#F4F4F5',
    backgroundColor: '#1B1B1F',
    highlightColor: '#2563EB',
    borderRadius: 4,
  },
  bold_pop: {
    label: 'Bold Creator',
    fontFamily: 'Inter',
    fontSize: 48,
    fontWeight: 800,
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    highlightColor: '#2563EB',
    borderRadius: 0,
  },
  clean_box: {
    label: 'Clean Editorial Box',
    fontFamily: 'Inter',
    fontSize: 34,
    fontWeight: 600,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    highlightColor: '#2563EB',
    borderRadius: 8,
  },
  subtitle_bar: {
    label: 'Cinema Subtitle Bar',
    fontFamily: 'Inter',
    fontSize: 30,
    fontWeight: 500,
    color: '#F4F4F5',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    highlightColor: '#F4F4F5',
    borderRadius: 4,
  },
};

export const TRANSITION_PRESETS: { id: TransitionType; label: string; defaultDurationSec: number }[] = [
  { id: 'none', label: 'None', defaultDurationSec: 0 },
  { id: 'cut', label: 'Hard Cut', defaultDurationSec: 0 },
  { id: 'cross_dissolve', label: 'Cross Dissolve', defaultDurationSec: 0.5 },
  { id: 'dip_to_black', label: 'Dip to Black', defaultDurationSec: 0.6 },
  { id: 'dip_to_white', label: 'Dip to White', defaultDurationSec: 0.5 },
  { id: 'slide_left', label: 'Slide Left', defaultDurationSec: 0.4 },
  { id: 'slide_right', label: 'Slide Right', defaultDurationSec: 0.4 },
  { id: 'whip_pan', label: 'Whip Pan', defaultDurationSec: 0.3 },
  { id: 'zoom_in', label: 'Zoom In', defaultDurationSec: 0.4 },
  { id: 'zoom_out', label: 'Zoom Out', defaultDurationSec: 0.4 },
  { id: 'wipe', label: 'Linear Wipe', defaultDurationSec: 0.45 },
  { id: 'blur_dissolve', label: 'Blur Dissolve', defaultDurationSec: 0.5 },
];

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl_yt_doc_20m',
    name: 'Long-Form Documentary (Up to 20 min)',
    category: 'youtube_longform',
    description: 'Chaptered 16:9 timeline with character narration, lower thirds, and auto-ducked score.',
    aspectRatio: '16:9',
    fps: 30,
    recommendedDurationSec: 900,
    defaultCaptionStyle: 'minimal_studio',
    sampleSceneCount: 12,
    tags: ['youtube', 'documentary', 'chapters', '20min'],
  },
  {
    id: 'tpl_short_story_916',
    name: 'Vertical Story Reel (9:16)',
    category: 'short_form_social',
    description: 'Fast 5s visual beats with word-highlighted captions and safe-zone overlays.',
    aspectRatio: '9:16',
    fps: 60,
    recommendedDurationSec: 60,
    defaultCaptionStyle: 'karaoke_highlight',
    sampleSceneCount: 8,
    tags: ['reels', 'shorts', 'captions', 'speed-curve'],
  },
  {
    id: 'tpl_product_explainer',
    name: 'Product Explainer & Demo',
    category: 'explainer',
    description: 'Clean 16:9 brand-kit layout with callout shapes, B-roll PiP, and voiceover.',
    aspectRatio: '16:9',
    fps: 30,
    recommendedDurationSec: 180,
    defaultCaptionStyle: 'clean_box',
    sampleSceneCount: 10,
    tags: ['saas', 'explainer', 'brand-kit', 'canva-overlays'],
  },
  {
    id: 'tpl_course_module',
    name: 'Multilingual Course Lesson',
    category: 'education',
    description: 'Structured educational module with bilingual subtitles and chapter markers.',
    aspectRatio: '16:9',
    fps: 30,
    recommendedDurationSec: 600,
    defaultCaptionStyle: 'subtitle_bar',
    sampleSceneCount: 15,
    tags: ['education', 'multilingual', 'bilingual-subtitles'],
  },
  {
    id: 'tpl_podcast_clip',
    name: 'Podcast & Interview Highlight',
    category: 'podcast',
    description: 'Transcript-synced dialogue edit with Studio Sound and auto-filler removal.',
    aspectRatio: '1:1',
    fps: 30,
    recommendedDurationSec: 120,
    defaultCaptionStyle: 'karaoke_highlight',
    sampleSceneCount: 6,
    tags: ['podcast', 'descript-transcript', 'audio'],
  },
  {
    id: 'tpl_news_broadcast',
    name: 'Studio Briefing & Broadcast',
    category: 'news_broadcast',
    description: 'Lower-third speaker tags, B-roll overlays, and crisp broadcast typography.',
    aspectRatio: '16:9',
    fps: 30,
    recommendedDurationSec: 300,
    defaultCaptionStyle: 'broadcast_lower_third',
    sampleSceneCount: 9,
    tags: ['broadcast', 'lower-third', 'news'],
  },
];

/**
 * Unified feature registry synthesizing top capabilities across leading video platforms
 * so Web, Mobile, and API share a single authoritative capability map.
 */
export const PLATFORM_CAPABILITY_MATRIX = [
  {
    sourcePlatform: 'CapCut',
    features: [
      'AI Auto-Captions with word-level highlight & multilingual translation',
      'Multi-track layering (Video, B-Roll/PiP, Captions, Voiceover, Music/SFX)',
      'Speed Curves & optical-flow slow motion presets',
      'One-click transitions, Freeze Frame, Reverse, Compound Clips',
    ],
  },
  {
    sourcePlatform: 'VN Video Editor',
    features: [
      'Frame-accurate HH:MM:SS:FF timeline scrubbing & ripple editing',
      'Keyframe animation curves across position, scale, rotation, opacity & volume',
      'Color grading + .cube LUT presets & Adjustment tracks',
      'Chroma Key green-screen removal, linear/radial masking & music beat markers',
    ],
  },
  {
    sourcePlatform: 'Canva Video',
    features: [
      'Drag-and-drop canvas overlays (Text, Shapes, Lower Thirds, Badges, Logos)',
      'Magic Resize across 16:9, 9:16, 1:1, 4:5, and 21:9 with safe-zone guides',
      'MongoDB-synced Brand Kits (palette, fonts, watermark, caption defaults)',
      'Structured Project & Scene Template library',
    ],
  },
  {
    sourcePlatform: 'Descript',
    features: [
      'Transcript-to-Timeline sync with word-level non-destructive editing',
      'Filler-word ("um", "uh") & long-silence auto-trimming controls',
      'Studio Sound voice isolation, noise reduction & dialogue leveler',
    ],
  },
  {
    sourcePlatform: 'Runway Gen-4 & DaVinci Resolve / Premiere Pro',
    features: [
      '@CharacterName & World/Location visual consistency locking across 20-min stories',
      'Per-scene Director Camera Controls (shot type, motion, lens, lighting mood)',
      'Automatic Audio Ducking on music tracks under voiceover dialogue',
      'Long-form YouTube Chapter Markers & -14 LUFS server-side FFmpeg cloud export',
    ],
  },
] as const;

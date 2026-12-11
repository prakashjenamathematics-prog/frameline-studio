import type {
  AspectRatio,
  ChapterMarker,
  ExportConfig,
  ExportResolution,
  FrameRate,
  ProjectStatus,
  Scene,
  ScriptConfig,
  TimelineState,
  TranscriptSegment,
  WorldSetting,
} from '@frameline/shared';
import {
  DEFAULT_WORDS_PER_MINUTE,
  MAX_VIDEO_DURATION_SEC,
  createDefaultTimelineState,
} from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, Types, model } from 'mongoose';

export interface IProject {
  userId: Types.ObjectId;
  title: string;
  description?: string;
  status: ProjectStatus;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  resolution: ExportResolution;
  thumbnailUrl?: string;
  brandKitId?: Types.ObjectId;
  templateId?: string;
  scriptConfig: ScriptConfig;
  scenes: Scene[];
  worldSettings: WorldSetting[];
  transcript: TranscriptSegment[];
  chapters: ChapterMarker[];
  timeline: TimelineState;
  exportConfig: ExportConfig;
  syncVersion: number;
  lastEditedByDevice: 'web' | 'mobile';
  createdAt: Date;
  updatedAt: Date;
}

export type ProjectDocument = HydratedDocument<IProject>;

const sceneCameraSchema = new Schema(
  {
    shotType: {
      type: String,
      enum: [
        'establishing_wide',
        'wide',
        'medium',
        'medium_close_up',
        'close_up',
        'extreme_close_up',
        'over_the_shoulder',
        'aerial_drone',
        'pov',
      ],
      default: 'medium',
    },
    movement: {
      type: String,
      enum: [
        'static',
        'pan_left',
        'pan_right',
        'tilt_up',
        'tilt_down',
        'dolly_in',
        'dolly_out',
        'orbit',
        'handheld',
        'crane_up',
      ],
      default: 'static',
    },
    motionIntensity: { type: Number, min: 1, max: 10, default: 4 },
    lightingMood: {
      type: String,
      enum: [
        'natural_daylight',
        'golden_hour',
        'studio_softbox',
        'overcast_documentary',
        'moody_tungsten',
        'clean_high_key',
        'night_practical',
      ],
      default: 'natural_daylight',
    },
    lensMm: { type: Number, min: 12, max: 200, default: 35 },
  },
  { _id: false }
);

const sceneSchema = new Schema(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true, min: 0 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    chapterTitle: { type: String, trim: true, maxlength: 140 },
    narrationText: { type: String, default: '', maxlength: 5000 },
    visualPrompt: { type: String, default: '', maxlength: 3000 },
    negativePrompt: { type: String, maxlength: 1000 },
    characterHandles: { type: [String], default: [] },
    characterIds: { type: [String], default: [] },
    worldSettingId: { type: String },
    camera: { type: sceneCameraSchema, default: () => ({}) },
    estimatedDurationSec: { type: Number, min: 0.5, max: 300, default: 6 },
    lockedDurationSec: { type: Number, min: 0.5, max: 300 },
    voiceId: { type: String },
    status: {
      type: String,
      enum: ['draft', 'queued', 'generating', 'ready', 'failed'],
      default: 'draft',
    },
    generatedVideoUrl: { type: String },
    generatedAudioUrl: { type: String },
    thumbnailUrl: { type: String },
    generationJobId: { type: String },
    errorMessage: { type: String },
  },
  { _id: false }
);

const worldSettingSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    environmentPrompt: { type: String, required: true, maxlength: 2000 },
    lightingMood: { type: String, default: 'natural_daylight' },
    colorPaletteNote: { type: String, maxlength: 400 },
    referenceImageUrl: { type: String },
    visualSeed: { type: Number, default: () => Math.floor(100000 + Math.random() * 899999) },
  },
  { _id: false }
);

const transcriptWordSchema = new Schema(
  {
    word: { type: String, required: true },
    startSec: { type: Number, required: true, min: 0 },
    endSec: { type: Number, required: true, min: 0 },
    confidence: { type: Number, min: 0, max: 1, default: 0.98 },
    isFiller: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
  },
  { _id: false }
);

const transcriptSegmentSchema = new Schema(
  {
    id: { type: String, required: true },
    sceneId: { type: String, required: true },
    speakerName: { type: String },
    characterHandle: { type: String },
    text: { type: String, required: true },
    translatedText: { type: String },
    startSec: { type: Number, required: true, min: 0 },
    endSec: { type: Number, required: true, min: 0 },
    words: { type: [transcriptWordSchema], default: [] },
  },
  { _id: false }
);

const chapterMarkerSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    timeSec: { type: Number, required: true, min: 0, max: MAX_VIDEO_DURATION_SEC },
    color: { type: String },
  },
  { _id: false }
);

const keyframeSchema = new Schema(
  {
    id: { type: String, required: true },
    timeSec: { type: Number, required: true, min: 0 },
    property: {
      type: String,
      enum: [
        'x',
        'y',
        'scaleX',
        'scaleY',
        'rotation',
        'opacity',
        'volume',
        'cropTop',
        'cropRight',
        'cropBottom',
        'cropLeft',
      ],
      required: true,
    },
    value: { type: Number, required: true },
    easing: {
      type: String,
      enum: ['linear', 'easeIn', 'easeOut', 'easeInOut', 'cubicBezier'],
      default: 'easeInOut',
    },
    bezier: { type: [Number], default: undefined },
  },
  { _id: false }
);

const speedCurveSchema = new Schema(
  {
    mode: { type: String, enum: ['constant', 'curve'], default: 'constant' },
    preset: {
      type: String,
      enum: ['none', 'montage', 'hero', 'bullet', 'jump_cut', 'flash_in', 'flash_out', 'custom'],
      default: 'none',
    },
    points: {
      type: [
        new Schema(
          {
            position: { type: Number, min: 0, max: 1, required: true },
            speed: { type: Number, min: 0.1, max: 10, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    opticalFlow: { type: Boolean, default: false },
    keepAudioPitch: { type: Boolean, default: true },
  },
  { _id: false }
);

const colorGradeSchema = new Schema(
  {
    lutId: { type: String },
    lutIntensity: { type: Number, min: 0, max: 100, default: 100 },
    exposure: { type: Number, min: -100, max: 100, default: 0 },
    contrast: { type: Number, min: -100, max: 100, default: 0 },
    saturation: { type: Number, min: -100, max: 100, default: 0 },
    hueShift: { type: Number, min: -180, max: 180, default: 0 },
    blurPx: { type: Number, min: 0, max: 30, default: 0 },
    temperature: { type: Number, min: -100, max: 100, default: 0 },
    tint: { type: Number, min: -100, max: 100, default: 0 },
    highlights: { type: Number, min: -100, max: 100, default: 0 },
    shadows: { type: Number, min: -100, max: 100, default: 0 },
    vignette: { type: Number, min: 0, max: 100, default: 0 },
    sharpen: { type: Number, min: 0, max: 100, default: 0 },
  },
  { _id: false }
);

const chromaKeySchema = new Schema(
  {
    enabled: { type: Boolean, default: false },
    keyColor: { type: String, default: '#00B140' },
    intensity: { type: Number, min: 0, max: 100, default: 35 },
    smoothness: { type: Number, min: 0, max: 100, default: 20 },
    spillSuppression: { type: Number, min: 0, max: 100, default: 30 },
  },
  { _id: false }
);

const maskSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['none', 'linear', 'mirror', 'radial', 'rectangle', 'ellipse', 'ai_subject'],
      default: 'none',
    },
    centerX: { type: Number, min: 0, max: 1, default: 0.5 },
    centerY: { type: Number, min: 0, max: 1, default: 0.5 },
    width: { type: Number, min: 0.01, max: 1, default: 0.5 },
    height: { type: Number, min: 0.01, max: 1, default: 0.5 },
    rotation: { type: Number, default: 0 },
    feather: { type: Number, min: 0, max: 100, default: 10 },
    invert: { type: Boolean, default: false },
  },
  { _id: false }
);

const transitionSchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        'none',
        'cut',
        'cross_dissolve',
        'dip_to_black',
        'dip_to_white',
        'slide_left',
        'slide_right',
        'slide_up',
        'slide_down',
        'whip_pan',
        'zoom_in',
        'zoom_out',
        'wipe',
        'blur_dissolve',
      ],
      default: 'none',
    },
    durationSec: { type: Number, min: 0, max: 5, default: 0.4 },
    easing: {
      type: String,
      enum: ['linear', 'easeIn', 'easeOut', 'easeInOut', 'cubicBezier'],
      default: 'easeInOut',
    },
  },
  { _id: false }
);

const transformSchema = new Schema(
  {
    x: { type: Number, default: 0.5 },
    y: { type: Number, default: 0.5 },
    width: { type: Number, default: 1 },
    height: { type: Number, default: 1 },
    scaleX: { type: Number, default: 1 },
    scaleY: { type: Number, default: 1 },
    rotation: { type: Number, default: 0 },
    opacity: { type: Number, min: 0, max: 1, default: 1 },
    flipX: { type: Boolean, default: false },
    flipY: { type: Boolean, default: false },
    zIndex: { type: Number, default: 1 },
    anchorX: { type: Number, default: 0.5 },
    anchorY: { type: Number, default: 0.5 },
  },
  { _id: false }
);

const timelineClipSchema = new Schema(
  {
    id: { type: String, required: true },
    trackId: { type: String, required: true },
    kind: {
      type: String,
      enum: [
        'video',
        'image',
        'text',
        'caption',
        'shape',
        'sticker',
        'voiceover',
        'music',
        'sfx',
        'adjustment',
      ],
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    sceneId: { type: String },
    assetId: { type: String },
    mediaUrl: { type: String },
    thumbnailUrl: { type: String },
    startTimeSec: { type: Number, required: true, min: 0, max: MAX_VIDEO_DURATION_SEC },
    durationSec: { type: Number, required: true, min: 0.05, max: MAX_VIDEO_DURATION_SEC },
    sourceInSec: { type: Number, min: 0, default: 0 },
    sourceOutSec: { type: Number, min: 0, default: 0 },
    speed: { type: Number, min: 0.25, max: 4, default: 1 },
    speedCurve: { type: speedCurveSchema },
    transform: { type: transformSchema, default: () => ({}) },
    keyframes: { type: [keyframeSchema], default: [] },
    colorGrade: { type: colorGradeSchema },
    layerEffects: { type: Schema.Types.Mixed },
    drawStrokes: { type: [Schema.Types.Mixed], default: undefined },
    chromaKey: { type: chromaKeySchema },
    mask: { type: maskSchema },
    blendMode: {
      type: String,
      enum: [
        'normal',
        'multiply',
        'screen',
        'overlay',
        'darken',
        'lighten',
        'soft_light',
        'difference',
        'color_dodge',
      ],
      default: 'normal',
    },
    transitionIn: { type: transitionSchema },
    transitionOut: { type: transitionSchema },
    text: { type: Schema.Types.Mixed },
    shape: { type: Schema.Types.Mixed },
    audio: { type: Schema.Types.Mixed },
    frozen: { type: Boolean, default: false },
    reversed: { type: Boolean, default: false },
    crop: { type: Schema.Types.Mixed },
    animation: { type: Schema.Types.Mixed },
    compoundGroupId: { type: String },
    locked: { type: Boolean, default: false },
  },
  { _id: false }
);

const timelineTrackSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['video', 'broll_overlay', 'text_caption', 'voiceover', 'music_sfx', 'adjustment'],
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    order: { type: Number, required: true },
    height: { type: Number, min: 32, max: 140, default: 56 },
    muted: { type: Boolean, default: false },
    solo: { type: Boolean, default: false },
    locked: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    volume: { type: Number, min: 0, max: 2, default: 1 },
    autoDucking: {
      type: new Schema(
        {
          enabled: { type: Boolean, default: false },
          triggerTrackTypes: { type: [String], default: ['voiceover'] },
          reductionDb: { type: Number, min: -40, max: 0, default: -14 },
          attackMs: { type: Number, min: 10, max: 2000, default: 180 },
          releaseMs: { type: Number, min: 10, max: 3000, default: 420 },
        },
        { _id: false }
      ),
    },
    clips: { type: [timelineClipSchema], default: [] },
  },
  { _id: false }
);

const timelineMarkerSchema = new Schema(
  {
    id: { type: String, required: true },
    timeSec: { type: Number, required: true, min: 0, max: MAX_VIDEO_DURATION_SEC },
    label: { type: String, required: true, maxlength: 120 },
    type: {
      type: String,
      enum: ['chapter', 'beat', 'note', 'cut_suggestion'],
      default: 'note',
    },
    color: { type: String },
  },
  { _id: false }
);

const scriptConfigSchema = new Schema(
  {
    rawScript: { type: String, default: '', maxlength: 80000 },
    scriptLanguage: { type: String, default: 'en' },
    voiceoverLanguage: { type: String, default: 'en' },
    voiceoverAccent: { type: String },
    subtitleLanguage: { type: String, default: 'en' },
    targetWordsPerMinute: { type: Number, min: 80, max: 240, default: DEFAULT_WORDS_PER_MINUTE },
    targetDurationSec: {
      type: Number,
      min: 5,
      max: MAX_VIDEO_DURATION_SEC,
      default: 600,
    },
    autoRemoveFillers: { type: Boolean, default: true },
    autoTrimSilenceMs: { type: Number, min: 200, max: 5000, default: 750 },
    bilingualSubtitles: { type: Boolean, default: false },
  },
  { _id: false }
);

const exportConfigSchema = new Schema(
  {
    resolution: { type: String, enum: ['720p', '1080p', '2k', '4k'], default: '1080p' },
    fps: { type: Number, enum: [24, 25, 30, 60], default: 30 },
    format: { type: String, enum: ['mp4', 'webm', 'mov'], default: 'mp4' },
    codec: { type: String, enum: ['h264', 'h265', 'vp9'], default: 'h264' },
    videoBitrateKbps: { type: Number, min: 1000, max: 80000, default: 12000 },
    audioBitrateKbps: { type: Number, min: 96, max: 512, default: 192 },
    normalizeLoudnessLufs: { type: Number, min: -24, max: -8, default: -14 },
    captionMode: {
      type: String,
      enum: ['none', 'burn_in', 'srt', 'vtt'],
      default: 'burn_in',
    },
    subtitleLanguage: { type: String, default: 'en' },
    includeChapters: { type: Boolean, default: true },
    includeWatermark: { type: Boolean, default: false },
  },
  { _id: false }
);

const timelineStateSchema = new Schema(
  {
    durationSec: { type: Number, min: 0, max: MAX_VIDEO_DURATION_SEC, default: 0 },
    zoomPixelsPerSec: { type: Number, min: 4, max: 400, default: 40 },
    rippleEditEnabled: { type: Boolean, default: true },
    magneticSnapping: { type: Boolean, default: true },
    beatSnapEnabled: { type: Boolean, default: true },
    tracks: { type: [timelineTrackSchema], default: () => createDefaultTimelineState().tracks },
    markers: { type: [timelineMarkerSchema], default: [] },
  },
  { _id: false }
);

const projectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['draft', 'generating', 'editing', 'rendering', 'exported'],
      default: 'draft',
    },
    aspectRatio: {
      type: String,
      enum: ['16:9', '9:16', '1:1', '4:5', '21:9'],
      default: '16:9',
    },
    fps: { type: Number, enum: [24, 25, 30, 60], default: 30 },
    resolution: { type: String, enum: ['720p', '1080p', '2k', '4k'], default: '1080p' },
    thumbnailUrl: { type: String },
    brandKitId: { type: Schema.Types.ObjectId, ref: 'BrandKit' },
    templateId: { type: String },
    scriptConfig: { type: scriptConfigSchema, default: () => ({}) },
    scenes: { type: [sceneSchema], default: [] },
    worldSettings: { type: [worldSettingSchema], default: [] },
    transcript: { type: [transcriptSegmentSchema], default: [] },
    chapters: { type: [chapterMarkerSchema], default: [] },
    timeline: { type: timelineStateSchema, default: () => createDefaultTimelineState() },
    exportConfig: { type: exportConfigSchema, default: () => ({}) },
    syncVersion: { type: Number, min: 1, default: 1 },
    lastEditedByDevice: { type: String, enum: ['web', 'mobile'], default: 'web' },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        if (ret.brandKitId) ret.brandKitId = String(ret.brandKitId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ userId: 1, updatedAt: -1 });

export const ProjectModel =
  (mongoose.models.Project as mongoose.Model<IProject>) ||
  model<IProject>('Project', projectSchema);

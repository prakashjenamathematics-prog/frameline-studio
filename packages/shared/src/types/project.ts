import type {
  AspectRatio,
  ExportFormat,
  ExportResolution,
  FrameRate,
  LanguageCode,
  VideoCodec,
} from './common';
import type { WorldSetting } from './character';
import type { ChapterMarker, Scene, ScriptConfig, TranscriptSegment } from './script';
import type { TimelineState } from './timeline';

export type ProjectStatus = 'draft' | 'generating' | 'editing' | 'rendering' | 'exported';

export type CaptionExportMode = 'none' | 'burn_in' | 'srt' | 'vtt';

export interface ExportConfig {
  resolution: ExportResolution;
  fps: FrameRate;
  format: ExportFormat;
  codec: VideoCodec;
  videoBitrateKbps?: number;
  audioBitrateKbps?: number;
  normalizeLoudnessLufs?: number; // e.g. -14 LUFS for YouTube/Social
  captionMode: CaptionExportMode;
  subtitleLanguage?: LanguageCode;
  includeChapters: boolean;
  includeWatermark: boolean;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  resolution: ExportResolution;
  thumbnailUrl?: string;
  brandKitId?: string;
  templateId?: string;
  scriptConfig: ScriptConfig;
  scenes: Scene[];
  worldSettings: WorldSetting[];
  transcript: TranscriptSegment[];
  chapters: ChapterMarker[];
  timeline: TimelineState;
  exportConfig: ExportConfig;
  /** Optimistic concurrency / cloud sync revision counter across Web & Mobile */
  syncVersion: number;
  lastEditedByDevice?: 'web' | 'mobile';
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  status: ProjectStatus;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  resolution: ExportResolution;
  durationSec: number;
  sceneCount: number;
  thumbnailUrl?: string;
  syncVersion: number;
  updatedAt: string;
}

export type MediaAssetType = 'video' | 'image' | 'audio' | 'lut' | 'font';

export interface MediaAsset {
  id: string;
  userId: string;
  projectId?: string;
  type: MediaAssetType;
  name: string;
  url: string;
  thumbnailUrl?: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  waveformPeaks?: number[];
  beatMarkers?: number[];
  source: 'upload' | 'ai_generated' | 'stock' | 'brand_kit';
  tags: string[];
  createdAt: string;
}

export type JobType =
  | 'script_breakdown'
  | 'scene_video_generation'
  | 'scene_tts_generation'
  | 'auto_captions'
  | 'batch_scene_generation'
  | 'project_export';

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface JobRecord {
  id: string;
  userId: string;
  projectId: string;
  sceneId?: string;
  type: JobType;
  status: JobStatus;
  progress: number; // 0..100
  stageLabel: string;
  provider: string;
  payload: Record<string, unknown>;
  result?: {
    outputUrl?: string;
    subtitleUrl?: string;
    thumbnailUrl?: string;
    durationSec?: number;
    fileSizeBytes?: number;
    metadata?: Record<string, unknown>;
  };
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category:
    | 'youtube_longform'
    | 'short_form_social'
    | 'explainer'
    | 'education'
    | 'podcast'
    | 'news_broadcast';
  description: string;
  aspectRatio: AspectRatio;
  fps: FrameRate;
  recommendedDurationSec: number;
  defaultCaptionStyle: string;
  sampleSceneCount: number;
  tags: string[];
}

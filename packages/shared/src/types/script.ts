import type { LanguageCode } from './common';

export type CameraShotType =
  | 'establishing_wide'
  | 'wide'
  | 'medium'
  | 'medium_close_up'
  | 'close_up'
  | 'extreme_close_up'
  | 'over_the_shoulder'
  | 'aerial_drone'
  | 'pov';

export type CameraMovement =
  | 'static'
  | 'pan_left'
  | 'pan_right'
  | 'tilt_up'
  | 'tilt_down'
  | 'dolly_in'
  | 'dolly_out'
  | 'orbit'
  | 'handheld'
  | 'crane_up';

export type LightingMood =
  | 'natural_daylight'
  | 'golden_hour'
  | 'studio_softbox'
  | 'overcast_documentary'
  | 'moody_tungsten'
  | 'clean_high_key'
  | 'night_practical';

export interface SceneCameraControl {
  shotType: CameraShotType;
  movement: CameraMovement;
  motionIntensity: number; // 1–10
  lightingMood: LightingMood;
  lensMm?: number; // e.g. 24, 35, 50, 85
}

export interface TranscriptWord {
  word: string;
  startSec: number;
  endSec: number;
  confidence: number;
  isFiller?: boolean; // Descript-style filler detection ("um", "uh", "like")
  deleted?: boolean; // Text-based editing non-destructive cut flag
}

export interface TranscriptSegment {
  id: string;
  sceneId: string;
  speakerName?: string;
  characterHandle?: string;
  text: string;
  translatedText?: string;
  startSec: number;
  endSec: number;
  words: TranscriptWord[];
}

export interface ChapterMarker {
  id: string;
  title: string;
  timeSec: number;
  color?: string;
}

export type SceneGenerationStatus =
  | 'draft'
  | 'queued'
  | 'generating'
  | 'ready'
  | 'failed';

export interface Scene {
  id: string;
  order: number;
  title: string;
  chapterTitle?: string;
  narrationText: string;
  visualPrompt: string;
  negativePrompt?: string;
  /** Extracted @CharacterName handles locked to this scene */
  characterHandles: string[];
  characterIds: string[];
  worldSettingId?: string;
  camera: SceneCameraControl;
  estimatedDurationSec: number;
  lockedDurationSec?: number;
  voiceId?: string;
  status: SceneGenerationStatus;
  generatedVideoUrl?: string;
  generatedAudioUrl?: string;
  thumbnailUrl?: string;
  generationJobId?: string;
  errorMessage?: string;
}

export interface ScriptConfig {
  rawScript: string;
  scriptLanguage: LanguageCode;
  voiceoverLanguage: LanguageCode;
  voiceoverAccent?: string;
  subtitleLanguage: LanguageCode;
  targetWordsPerMinute: number;
  targetDurationSec: number; // Max 1200 (20:00)
  autoRemoveFillers: boolean;
  autoTrimSilenceMs?: number;
  bilingualSubtitles: boolean;
}

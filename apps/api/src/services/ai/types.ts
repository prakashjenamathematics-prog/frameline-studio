import type {
  AspectRatio,
  AutoBreakdownOptions,
  AutoBreakdownResult,
  Character,
  LanguageCode,
  Scene,
  TranscriptWord,
  WorldSetting,
} from '@frameline/shared';

export interface LockedCharacterPayload {
  id: string;
  handle: string;
  name: string;
  descriptionPrompt: string;
  wardrobePrompt?: string;
  stylePrompt?: string;
  negativePrompt?: string;
  visualSeed: number;
  referenceImageUrl?: string;
  voiceId: string;
}

export interface VideoGenerationRequest {
  projectId: string;
  scene: Scene;
  aspectRatio: AspectRatio;
  fps: number;
  lockedCharacters: LockedCharacterPayload[];
  worldSetting?: WorldSetting;
}

export interface VideoGenerationResult {
  videoUrl: string;
  thumbnailUrl: string;
  durationSec: number;
  width: number;
  height: number;
  provider: string;
  compiledPrompt: string;
  characterSeeds: number[];
}

export interface TTSGenerationRequest {
  projectId: string;
  scene: Scene;
  language: LanguageCode;
  accent?: string;
  voiceId: string;
  speed?: number;
  pitch?: number;
}

export interface TTSGenerationResult {
  audioUrl: string;
  durationSec: number;
  waveformPeaks: number[];
  words: TranscriptWord[];
  provider: string;
}

export interface SubtitleTranslationRequest {
  text: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
}

export interface ILLMAdapter {
  readonly providerName: string;
  breakdownScript(rawScript: string, options: AutoBreakdownOptions): Promise<AutoBreakdownResult>;
  translateText(request: SubtitleTranslationRequest): Promise<string>;
}

export interface IVideoGenAdapter {
  readonly providerName: string;
  generateSceneClip(request: VideoGenerationRequest): Promise<VideoGenerationResult>;
}

export interface ITTSAdapter {
  readonly providerName: string;
  synthesizeVoiceover(request: TTSGenerationRequest): Promise<TTSGenerationResult>;
}

export function buildLockedCharacterPayloads(characters: Character[]): LockedCharacterPayload[] {
  return characters.map((char) => ({
    id: char.id,
    handle: char.handle,
    name: char.name,
    descriptionPrompt: char.descriptionPrompt,
    wardrobePrompt: char.wardrobePrompt,
    stylePrompt: char.stylePrompt,
    negativePrompt: char.negativePrompt,
    visualSeed: char.visualSeed,
    referenceImageUrl: char.referenceImageUrl,
    voiceId: char.voiceId,
  }));
}

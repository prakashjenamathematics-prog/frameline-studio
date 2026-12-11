import type { LanguageCode } from './common';

export interface CharacterReferenceImage {
  url: string;
  angle: 'front' | 'profile' | 'three_quarter' | 'full_body' | 'expression';
  caption?: string;
}

/**
 * Character Consistency record synced across Web & Mobile.
 * Mentioning @handle in any scene locks these prompts and voice parameters into generation payloads.
 */
export interface Character {
  id: string;
  userId: string;
  name: string;
  /** Normalized mention handle without leading '@' (e.g. "Aarav" -> "@Aarav") */
  handle: string;
  descriptionPrompt: string;
  wardrobePrompt?: string;
  stylePrompt?: string;
  negativePrompt?: string;
  visualSeed: number;
  referenceImageUrl?: string;
  referenceImages: CharacterReferenceImage[];
  voiceId: string;
  voiceLanguage: LanguageCode;
  voiceAccent?: string;
  voiceSpeed?: number;
  voicePitch?: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Runway Gen-4 inspired World / Location consistency anchor
 * keeps lighting, environment, and visual palette coherent across long 20-minute stories.
 */
export interface WorldSetting {
  id: string;
  name: string;
  environmentPrompt: string;
  lightingMood: string;
  colorPaletteNote?: string;
  referenceImageUrl?: string;
  visualSeed: number;
}

import path from 'node:path';
import type {
  AutoBreakdownOptions,
  AutoBreakdownResult,
  LanguageCode,
  TranscriptWord,
} from '@frameline/shared';
import { SUPPORTED_LANGUAGES, autoBreakdownScript } from '@frameline/shared';
import {
  ensureStorageSubdir,
  generateSceneThumbnailSvg,
  generateSyntheticSceneMp4,
  generateSyntheticVoiceWav,
  getPreviewDimensions,
} from './mediaHelpers';
import type {
  ILLMAdapter,
  ITTSAdapter,
  IVideoGenAdapter,
  SubtitleTranslationRequest,
  TTSGenerationRequest,
  TTSGenerationResult,
  VideoGenerationRequest,
  VideoGenerationResult,
} from './types';

const FILLER_SET = new Set(['um', 'uh', 'erm', 'hmm', 'like', 'basically']);

const MOCK_LANGUAGE_TAG: Record<LanguageCode, string> = {
  en: '',
  hi: '[हिन्दी]',
  or: '[ଓଡ଼ିଆ]',
  es: '[ES]',
  fr: '[FR]',
  ja: '[日本語]',
  de: '[DE]',
  pt: '[PT]',
  ar: '[العربية]',
  ko: '[한국어]',
  bn: '[বাংলা]',
  ta: '[தமிழ்]',
  te: '[తెలుగు]',
  zh: '[中文]',
};

export class MockLLMAdapter implements ILLMAdapter {
  public readonly providerName = 'mock-llm-v1';

  async breakdownScript(
    rawScript: string,
    options: AutoBreakdownOptions
  ): Promise<AutoBreakdownResult> {
    return autoBreakdownScript(rawScript, options);
  }

  async translateText(request: SubtitleTranslationRequest): Promise<string> {
    if (request.sourceLanguage === request.targetLanguage) {
      return request.text;
    }
    const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === request.targetLanguage);
    const prefix = MOCK_LANGUAGE_TAG[request.targetLanguage] || `[${langInfo?.name ?? request.targetLanguage}]`;
    return `${prefix} ${request.text}`.trim();
  }
}

export class MockVideoGenAdapter implements IVideoGenAdapter {
  public readonly providerName = 'mock-video-ffmpeg-v1';

  async generateSceneClip(request: VideoGenerationRequest): Promise<VideoGenerationResult> {
    const { projectId, scene, aspectRatio, fps, lockedCharacters, worldSetting } = request;
    const dims = getPreviewDimensions(aspectRatio);
    const durationSec = scene.lockedDurationSec ?? scene.estimatedDurationSec ?? 6;

    const characterBlock =
      lockedCharacters.length > 0
        ? lockedCharacters
            .map(
              (c) =>
                `[@${c.handle} | seed:${c.visualSeed} | ${c.descriptionPrompt}${
                  c.wardrobePrompt ? ` | wardrobe:${c.wardrobePrompt}` : ''
                }]`
            )
            .join(' ')
        : 'No locked character anchors';

    const worldBlock = worldSetting
      ? `[World:${worldSetting.name} | seed:${worldSetting.visualSeed} | ${worldSetting.environmentPrompt}]`
      : '';

    const compiledPrompt = [
      scene.visualPrompt || scene.narrationText,
      `Camera: ${scene.camera.shotType}, ${scene.camera.movement} (intensity ${scene.camera.motionIntensity}/10), ${scene.camera.lensMm ?? 35}mm, ${scene.camera.lightingMood}.`,
      `Characters: ${characterBlock}.`,
      worldBlock,
    ]
      .filter(Boolean)
      .join(' ');

    const sceneDir = await ensureStorageSubdir('scenes', projectId);
    const safeSceneId = scene.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const mp4FileName = `${safeSceneId}.mp4`;
    const thumbFileName = `${safeSceneId}.svg`;
    const mp4Path = path.join(sceneDir, mp4FileName);
    const thumbPath = path.join(sceneDir, thumbFileName);

    await generateSceneThumbnailSvg({
      outputPath: thumbPath,
      sceneTitle: scene.title,
      shotType: scene.camera.shotType,
      movement: scene.camera.movement,
      characterHandles: scene.characterHandles,
      durationSec,
      width: dims.width,
      height: dims.height,
      sceneIndex: scene.order,
    });

    const renderedMp4 = await generateSyntheticSceneMp4({
      outputPath: mp4Path,
      width: dims.width,
      height: dims.height,
      durationSec,
      fps,
      sceneIndex: scene.order,
    });

    return {
      videoUrl: renderedMp4
        ? `/storage/scenes/${projectId}/${mp4FileName}`
        : `/storage/scenes/${projectId}/${thumbFileName}`,
      thumbnailUrl: `/storage/scenes/${projectId}/${thumbFileName}`,
      durationSec,
      width: dims.width,
      height: dims.height,
      provider: this.providerName,
      compiledPrompt,
      characterSeeds: lockedCharacters.map((c) => c.visualSeed),
    };
  }
}

export class MockTTSAdapter implements ITTSAdapter {
  public readonly providerName = 'mock-tts-wav-v1';

  async synthesizeVoiceover(request: TTSGenerationRequest): Promise<TTSGenerationResult> {
    const { projectId, scene } = request;
    const durationSec = Math.max(1.5, scene.lockedDurationSec ?? scene.estimatedDurationSec ?? 5);

    const audioDir = await ensureStorageSubdir('audio', projectId);
    const safeSceneId = scene.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const wavFileName = `${safeSceneId}_${request.language}.wav`;
    const wavPath = path.join(audioDir, wavFileName);

    const { waveformPeaks } = await generateSyntheticVoiceWav({
      outputPath: wavPath,
      durationSec,
      seed: scene.order * 19 + request.voiceId.length,
    });

    // Produce synchronized word-level timestamps for Descript transcript + CapCut karaoke captions
    const tokens = scene.narrationText
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const words: TranscriptWord[] = [];
    if (tokens.length > 0) {
      const slot = durationSec / tokens.length;
      tokens.forEach((word, index) => {
        const cleanLower = word.toLowerCase().replace(/[^a-z]/g, '');
        words.push({
          word,
          startSec: Math.round(index * slot * 100) / 100,
          endSec: Math.round((index + 1) * slot * 100) / 100,
          confidence: 0.97,
          isFiller: FILLER_SET.has(cleanLower),
          deleted: false,
        });
      });
    }

    return {
      audioUrl: `/storage/audio/${projectId}/${wavFileName}`,
      durationSec,
      waveformPeaks,
      words,
      provider: this.providerName,
    };
  }
}

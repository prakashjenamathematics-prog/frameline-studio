import { SUPPORTED_LANGUAGES } from '../constants/presets';
import type { LanguageCode } from '../types/common';
import {
  DEFAULT_BEAT_MAX_SEC,
  DEFAULT_BEAT_MIN_SEC,
  DEFAULT_WORDS_PER_MINUTE,
  MAX_VIDEO_DURATION_SEC,
  MIN_BEAT_DURATION_SEC,
} from '../types/common';
import type {
  CameraMovement,
  CameraShotType,
  ChapterMarker,
  LightingMood,
  Scene,
} from '../types/script';

const CHARACTER_MENTION_REGEX = /@([A-Za-z0-9_]{2,32})/g;
const FILLER_WORD_REGEX = /\b(um+|uh+|erm+|hmm+|you know|sort of|kind of)\b/gi;

export interface ScenePacingMetric {
  sceneId: string;
  order: number;
  wordCount: number;
  estimatedDurationSec: number;
  effectiveDurationSec: number;
  effectiveWpm: number;
  startSec: number;
  endSec: number;
}

export interface ScriptPacingSummary {
  totalWords: number;
  totalDurationSec: number;
  maxAllowedDurationSec: number;
  remainingSec: number;
  utilizationPct: number;
  averageWpm: number;
  exceedsLimit: boolean;
  warnings: string[];
  scenes: ScenePacingMetric[];
}

export interface AutoBreakdownOptions {
  language?: LanguageCode;
  wordsPerMinute?: number;
  minBeatSec?: number;
  maxBeatSec?: number;
  maxTotalDurationSec?: number;
  defaultLightingMood?: LightingMood;
}

export interface AutoBreakdownResult {
  scenes: Scene[];
  chapters: ChapterMarker[];
  pacing: ScriptPacingSummary;
  detectedCharacterHandles: string[];
}

/**
 * Counts spoken words reliably across Latin, Indic (Hindi/Odia/Bengali/Tamil/Telugu),
 * Arabic, and CJK (Japanese/Chinese/Korean) scripts.
 */
export function countScriptWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;

  // Strip @Character tags only if isolated stage directions? Keep spoken names but ignore standalone [stage cues]
  const withoutStageDirections = cleaned.replace(/\[[^\]]*\]/g, ' ').trim();
  if (!withoutStageDirections) return 0;

  // Count CJK ideographs/kana individually (~2.3 chars ~ 1 spoken English word equivalent)
  const cjkMatches = withoutStageDirections.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g);
  const nonCjkText = withoutStageDirections.replace(
    /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g,
    ' '
  );

  const spacedWords = nonCjkText
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}@]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);

  const cjkWordEquivalent = cjkMatches ? Math.ceil(cjkMatches.length / 2.2) : 0;
  return spacedWords.length + cjkWordEquivalent;
}

export function getDefaultWpmForLanguage(language: LanguageCode): number {
  return SUPPORTED_LANGUAGES.find((item) => item.code === language)?.defaultWpm ?? DEFAULT_WORDS_PER_MINUTE;
}

/**
 * Estimates narration duration in seconds using realistic studio cadence (~130–150 WPM).
 */
export function estimateSpeechDurationSec(
  text: string,
  language: LanguageCode = 'en',
  wordsPerMinute?: number
): number {
  const words = countScriptWords(text);
  if (words === 0) return 0;

  const wpm = Math.max(80, Math.min(240, wordsPerMinute ?? getDefaultWpmForLanguage(language)));
  const rawSeconds = (words / wpm) * 60;
  // Account slightly for natural punctuation pauses
  const pauseCount = (text.match(/[.!?।。！？;]/g) ?? []).length;
  const pausePadding = Math.min(pauseCount * 0.28, rawSeconds * 0.18);

  return Math.round((rawSeconds + pausePadding) * 10) / 10;
}

/**
 * Extracts unique normalized @CharacterName handles referenced in a scene or script.
 */
export function extractCharacterMentions(text: string): string[] {
  const seen = new Set<string>();
  const handles: string[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(CHARACTER_MENTION_REGEX.source, 'g');

  while ((match = regex.exec(text)) !== null) {
    const handle = match[1];
    if (handle) {
      const normalizedKey = handle.toLowerCase();
      if (!seen.has(normalizedKey)) {
        seen.add(normalizedKey);
        handles.push(handle);
      }
    }
  }

  return handles;
}

/**
 * Descript-inspired utility to strip conversational filler words from narration text.
 */
export function stripFillerWords(text: string): { cleanedText: string; removedCount: number } {
  let removedCount = 0;
  const cleanedText = text
    .replace(FILLER_WORD_REGEX, () => {
      removedCount += 1;
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim();

  return { cleanedText, removedCount };
}

/**
 * Calculates full pacing summary up to 20 minutes (1200 seconds) across all scenes.
 */
export function calculateScriptPacing(
  scenes: Pick<Scene, 'id' | 'order' | 'narrationText' | 'lockedDurationSec'>[],
  options: {
    language?: LanguageCode;
    wordsPerMinute?: number;
    maxDurationSec?: number;
  } = {}
): ScriptPacingSummary {
  const language = options.language ?? 'en';
  const wpm = options.wordsPerMinute ?? getDefaultWpmForLanguage(language);
  const maxAllowedDurationSec = Math.min(
    MAX_VIDEO_DURATION_SEC,
    Math.max(10, options.maxDurationSec ?? MAX_VIDEO_DURATION_SEC)
  );

  let cursorSec = 0;
  let totalWords = 0;
  const warnings: string[] = [];
  const metrics: ScenePacingMetric[] = [];

  const sorted = [...scenes].sort((a, b) => a.order - b.order);

  for (const scene of sorted) {
    const wordCount = countScriptWords(scene.narrationText);
    const estimatedDurationSec = Math.max(
      MIN_BEAT_DURATION_SEC,
      estimateSpeechDurationSec(scene.narrationText, language, wpm)
    );
    const effectiveDurationSec =
      scene.lockedDurationSec !== undefined && scene.lockedDurationSec > 0
        ? scene.lockedDurationSec
        : estimatedDurationSec;

    const effectiveWpm =
      effectiveDurationSec > 0 ? Math.round((wordCount / effectiveDurationSec) * 60) : 0;

    if (wordCount > 0 && effectiveWpm > 185) {
      warnings.push(
        `Scene ${scene.order + 1} is paced very fast (${effectiveWpm} WPM). Consider splitting into two visual beats.`
      );
    } else if (wordCount > 0 && effectiveWpm < 90 && scene.lockedDurationSec) {
      warnings.push(
        `Scene ${scene.order + 1} has sparse narration (${effectiveWpm} WPM) for its locked duration.`
      );
    }

    const startSec = Math.round(cursorSec * 10) / 10;
    cursorSec += effectiveDurationSec;
    const endSec = Math.round(cursorSec * 10) / 10;
    totalWords += wordCount;

    metrics.push({
      sceneId: scene.id,
      order: scene.order,
      wordCount,
      estimatedDurationSec,
      effectiveDurationSec,
      effectiveWpm,
      startSec,
      endSec,
    });
  }

  const totalDurationSec = Math.round(cursorSec * 10) / 10;
  const remainingSec = Math.max(0, Math.round((maxAllowedDurationSec - totalDurationSec) * 10) / 10);
  const utilizationPct = Math.min(
    999,
    Math.round((totalDurationSec / maxAllowedDurationSec) * 1000) / 10
  );
  const averageWpm = totalDurationSec > 0 ? Math.round((totalWords / totalDurationSec) * 60) : wpm;
  const exceedsLimit = totalDurationSec > maxAllowedDurationSec;

  if (exceedsLimit) {
    warnings.unshift(
      `Script duration (${Math.round(totalDurationSec)}s) exceeds the ${Math.round(
        maxAllowedDurationSec / 60
      )}-minute limit by ${Math.round(totalDurationSec - maxAllowedDurationSec)}s.`
    );
  }

  return {
    totalWords,
    totalDurationSec,
    maxAllowedDurationSec,
    remainingSec,
    utilizationPct,
    averageWpm,
    exceedsLimit,
    warnings,
    scenes: metrics,
  };
}

const SHOT_ROTATION: CameraShotType[] = [
  'establishing_wide',
  'medium',
  'close_up',
  'over_the_shoulder',
  'wide',
  'medium_close_up',
];

const MOVEMENT_ROTATION: CameraMovement[] = [
  'dolly_in',
  'static',
  'pan_right',
  'dolly_out',
  'handheld',
  'pan_left',
];

/**
 * One-click Auto-Scene Breakdown: splits a long script (up to 20 minutes) into
 * timed 5–10s visual beats with automatic @CharacterName detection, chapter markers,
 * and alternating cinematic camera direction.
 */
export function autoBreakdownScript(
  rawScript: string,
  options: AutoBreakdownOptions = {}
): AutoBreakdownResult {
  const language = options.language ?? 'en';
  const wpm = options.wordsPerMinute ?? getDefaultWpmForLanguage(language);
  const minBeatSec = Math.max(MIN_BEAT_DURATION_SEC, options.minBeatSec ?? DEFAULT_BEAT_MIN_SEC);
  const maxBeatSec = Math.max(minBeatSec + 1, options.maxBeatSec ?? DEFAULT_BEAT_MAX_SEC);
  const maxTotalDurationSec = Math.min(
    MAX_VIDEO_DURATION_SEC,
    options.maxTotalDurationSec ?? MAX_VIDEO_DURATION_SEC
  );
  const defaultLightingMood: LightingMood = options.defaultLightingMood ?? 'natural_daylight';

  const normalizedLines = rawScript
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let currentChapterTitle = 'Chapter 1: Opening';
  const rawBeats: { chapterTitle: string; text: string }[] = [];

  for (const line of normalizedLines) {
    // Recognize markdown headers (# Chapter...) or "SCENE:" / "CHAPTER:" markers
    const headingMatch = line.match(/^(?:#{1,3}\s+|CHAPTER\s*\d*[:.-]\s*|ACT\s*\d*[:.-]\s*)(.+)$/i);
    if (headingMatch && headingMatch[1]) {
      currentChapterTitle = headingMatch[1].trim();
      continue;
    }

    // Split paragraph into sentences while preserving punctuation
    const sentences = line
      .split(/(?<=[.!?।。！？])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let buffer = '';
    for (const sentence of sentences) {
      const candidate = buffer ? `${buffer} ${sentence}` : sentence;
      const candidateDuration = estimateSpeechDurationSec(candidate, language, wpm);

      if (candidateDuration <= maxBeatSec) {
        buffer = candidate;
      } else {
        if (buffer) {
          rawBeats.push({ chapterTitle: currentChapterTitle, text: buffer });
          buffer = '';
        }

        // If a single sentence itself exceeds maxBeatSec, chunk it cleanly by words
        const sentenceDuration = estimateSpeechDurationSec(sentence, language, wpm);
        if (sentenceDuration > maxBeatSec) {
          const words = sentence.split(/\s+/);
          const targetWordsPerChunk = Math.max(8, Math.floor((wpm / 60) * ((minBeatSec + maxBeatSec) / 2)));
          for (let i = 0; i < words.length; i += targetWordsPerChunk) {
            const chunk = words.slice(i, i + targetWordsPerChunk).join(' ').trim();
            if (chunk) {
              rawBeats.push({ chapterTitle: currentChapterTitle, text: chunk });
            }
          }
        } else {
          buffer = sentence;
        }
      }
    }

    if (buffer) {
      // Merge very short trailing fragments into the previous beat of the same chapter when possible
      const prev = rawBeats[rawBeats.length - 1];
      const bufferDuration = estimateSpeechDurationSec(buffer, language, wpm);
      if (
        prev &&
        prev.chapterTitle === currentChapterTitle &&
        bufferDuration < minBeatSec &&
        estimateSpeechDurationSec(`${prev.text} ${buffer}`, language, wpm) <= maxBeatSec + 1.5
      ) {
        prev.text = `${prev.text} ${buffer}`;
      } else {
        rawBeats.push({ chapterTitle: currentChapterTitle, text: buffer });
      }
    }
  }

  const scenes: Scene[] = [];
  const chapters: ChapterMarker[] = [];
  const allHandles = new Set<string>();
  let runningTimeSec = 0;
  let lastChapterRecorded: string | undefined;

  rawBeats.forEach((beat, index) => {
    const durationSec = Math.max(
      minBeatSec,
      Math.min(maxBeatSec + 2, estimateSpeechDurationSec(beat.text, language, wpm))
    );
    const handles = extractCharacterMentions(beat.text);
    handles.forEach((h) => allHandles.add(h));

    if (beat.chapterTitle !== lastChapterRecorded) {
      chapters.push({
        id: `chap_${chapters.length + 1}`,
        title: beat.chapterTitle,
        timeSec: Math.round(runningTimeSec * 10) / 10,
      });
      lastChapterRecorded = beat.chapterTitle;
    }

    const shotType = SHOT_ROTATION[index % SHOT_ROTATION.length] ?? 'medium';
    const movement = MOVEMENT_ROTATION[index % MOVEMENT_ROTATION.length] ?? 'static';
    const characterContext =
      handles.length > 0 ? `Featuring ${handles.map((h) => `@${h}`).join(', ')}. ` : '';

    scenes.push({
      id: `scene_${index + 1}`,
      order: index,
      title: `Scene ${index + 1}`,
      chapterTitle: beat.chapterTitle,
      narrationText: beat.text,
      visualPrompt: `${characterContext}Cinematic ${shotType.replace(/_/g, ' ')} shot depicting: ${beat.text}`,
      characterHandles: handles,
      characterIds: [],
      camera: {
        shotType,
        movement,
        motionIntensity: movement === 'static' ? 2 : 5,
        lightingMood: defaultLightingMood,
        lensMm: shotType === 'close_up' ? 85 : shotType === 'establishing_wide' ? 24 : 35,
      },
      estimatedDurationSec: Math.round(durationSec * 10) / 10,
      status: 'draft',
    });

    runningTimeSec += durationSec;
  });

  const pacing = calculateScriptPacing(scenes, {
    language,
    wordsPerMinute: wpm,
    maxDurationSec: maxTotalDurationSec,
  });

  return {
    scenes,
    chapters,
    pacing,
    detectedCharacterHandles: Array.from(allHandles),
  };
}

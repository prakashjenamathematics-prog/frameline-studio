export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9';

export type FrameRate = 24 | 25 | 30 | 60;

export type ExportResolution = '720p' | '1080p' | '2k' | '4k';

export type ExportFormat = 'mp4' | 'webm' | 'mov';

export type VideoCodec = 'h264' | 'h265' | 'vp9';

export type ThemeMode = 'dark' | 'light';

export type LanguageCode =
  | 'en'
  | 'hi'
  | 'or'
  | 'es'
  | 'fr'
  | 'ja'
  | 'de'
  | 'pt'
  | 'ar'
  | 'ko'
  | 'bn'
  | 'ta'
  | 'te'
  | 'zh';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  rtl: boolean;
  defaultWpm: number;
  accents: {
    id: string;
    label: string;
    voiceId: string;
    gender: 'neutral' | 'female' | 'male';
  }[];
}

export interface ResolutionDimensions {
  width: number;
  height: number;
}

export interface SafeZoneMargins {
  topPct: number;
  bottomPct: number;
  leftPct: number;
  rightPct: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export const MAX_VIDEO_DURATION_SEC = 1200; // Up to 20 minutes (20 * 60)
export const DEFAULT_WORDS_PER_MINUTE = 140; // Ideal narration cadence (130–150 WPM)
export const MIN_BEAT_DURATION_SEC = 3;
export const DEFAULT_BEAT_MIN_SEC = 5;
export const DEFAULT_BEAT_MAX_SEC = 10;

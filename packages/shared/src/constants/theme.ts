import type { ThemeMode } from '../types/common';
import type { TrackType } from '../types/timeline';

export interface StudioThemePalette {
  mode: ThemeMode;
  background: string;
  surface: string;
  elevatedPanel: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimarySoft: string;
  playhead: string;
  success: string;
  warning: string;
  danger: string;
  canvasBackdrop: string;
  timelineRulerBg: string;
  timelineTrackBg: string;
  timelineGridLine: string;
  trackColors: Record<TrackType, { bg: string; border: string; badge: string }>;
}

/**
 * Strict Matte Studio Design System (No neon, no purple/cyan gradients, no glow).
 * Shared verbatim across Web (Tailwind/CSS variables) and Mobile (NativeWind/StyleSheet).
 */
export const STUDIO_DARK_THEME: StudioThemePalette = {
  mode: 'dark',
  background: '#121214',
  surface: '#1B1B1F',
  elevatedPanel: '#242429',
  border: '#2E2E35',
  borderSubtle: '#232329',
  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  accentPrimary: '#2563EB',
  accentPrimaryHover: '#1D4ED8',
  accentPrimarySoft: 'rgba(37, 99, 235, 0.16)',
  playhead: '#EF4444',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  canvasBackdrop: '#0C0C0E',
  timelineRulerBg: '#16161A',
  timelineTrackBg: '#18181C',
  timelineGridLine: '#27272D',
  trackColors: {
    video: { bg: '#1E3A5F', border: '#2563EB', badge: '#2563EB' },
    broll_overlay: { bg: '#173E3B', border: '#0D9488', badge: '#0D9488' },
    text_caption: { bg: '#453114', border: '#D97706', badge: '#D97706' },
    voiceover: { bg: '#173A26', border: '#16A34A', badge: '#16A34A' },
    music_sfx: { bg: '#26294F', border: '#4F46E5', badge: '#4F46E5' },
    adjustment: { bg: '#2B313B', border: '#64748B', badge: '#64748B' },
  },
};

export const STUDIO_LIGHT_THEME: StudioThemePalette = {
  mode: 'light',
  background: '#FFFFFF',
  surface: '#F7F7F8',
  elevatedPanel: '#FFFFFF',
  border: '#E5E7EB',
  borderSubtle: '#F1F2F4',
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  accentPrimary: '#2563EB',
  accentPrimaryHover: '#1D4ED8',
  accentPrimarySoft: 'rgba(37, 99, 235, 0.10)',
  playhead: '#EF4444',
  success: '#15803D',
  warning: '#B45309',
  danger: '#B91C1C',
  canvasBackdrop: '#ECEEF1',
  timelineRulerBg: '#F3F4F6',
  timelineTrackBg: '#F9FAFB',
  timelineGridLine: '#E5E7EB',
  trackColors: {
    video: { bg: '#DBEAFE', border: '#2563EB', badge: '#2563EB' },
    broll_overlay: { bg: '#CCFBF1', border: '#0D9488', badge: '#0D9488' },
    text_caption: { bg: '#FEF3C7', border: '#D97706', badge: '#D97706' },
    voiceover: { bg: '#DCFCE7', border: '#16A34A', badge: '#16A34A' },
    music_sfx: { bg: '#E0E7FF', border: '#4F46E5', badge: '#4F46E5' },
    adjustment: { bg: '#E2E8F0', border: '#475569', badge: '#475569' },
  },
};

export const STUDIO_TYPOGRAPHY = {
  fontSans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  scale: {
    xs: 11,
    sm: 12,
    base: 14,
    md: 16,
    lg: 18,
    xl: 22,
    '2xl': 28,
  },
} as const;

export const STUDIO_SPACING = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

export const STUDIO_RADII = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 9999,
} as const;

export function getStudioTheme(mode: ThemeMode): StudioThemePalette {
  return mode === 'light' ? STUDIO_LIGHT_THEME : STUDIO_DARK_THEME;
}

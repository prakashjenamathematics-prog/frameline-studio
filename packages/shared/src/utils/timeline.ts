import { ASPECT_RATIO_PRESETS } from '../constants/presets';
import type { AspectRatio } from '../types/common';
import type {
  CanvasTransform,
  EasingType,
  Keyframe,
  KeyframeProperty,
  SpeedCurveConfig,
  TimelineState,
  TimelineTrack,
} from '../types/timeline';

export function createDefaultTransform(zIndex = 1): CanvasTransform {
  return {
    x: 0.5,
    y: 0.5,
    width: 1,
    height: 1,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    zIndex,
    anchorX: 0.5,
    anchorY: 0.5,
  };
}

/**
 * Initializes the default multi-track hybrid timeline (CapCut + VN + Canva + Resolve).
 */
export function createDefaultTimelineState(): TimelineState {
  const tracks: TimelineTrack[] = [
    {
      id: 'track_adjustment_1',
      type: 'adjustment',
      name: 'Color / LUT',
      order: 0,
      height: 44,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 1,
      clips: [],
    },
    {
      id: 'track_text_1',
      type: 'text_caption',
      name: 'Text & Captions',
      order: 1,
      height: 52,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 1,
      clips: [],
    },
    {
      id: 'track_overlay_1',
      type: 'broll_overlay',
      name: 'B-Roll / Overlay',
      order: 2,
      height: 58,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 1,
      clips: [],
    },
    {
      id: 'track_video_main',
      type: 'video',
      name: 'Main Video',
      order: 3,
      height: 68,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 1,
      clips: [],
    },
    {
      id: 'track_voiceover_1',
      type: 'voiceover',
      name: 'Voiceover',
      order: 4,
      height: 52,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 1,
      clips: [],
    },
    {
      id: 'track_music_1',
      type: 'music_sfx',
      name: 'Music & SFX',
      order: 5,
      height: 52,
      muted: false,
      solo: false,
      locked: false,
      hidden: false,
      volume: 0.65,
      autoDucking: {
        enabled: true,
        triggerTrackTypes: ['voiceover'],
        reductionDb: -14,
        attackMs: 180,
        releaseMs: 420,
      },
      clips: [],
    },
  ];

  return {
    durationSec: 0,
    zoomPixelsPerSec: 40,
    rippleEditEnabled: true,
    magneticSnapping: true,
    beatSnapEnabled: true,
    tracks,
    markers: [],
  };
}

export function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return x * x * x;
    case 'easeOut':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOut':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'cubicBezier':
    case 'linear':
    default:
      return x;
  }
}

/**
 * Evaluates a VN/CapCut keyframe channel at a clip-local timestamp.
 */
export function evaluateKeyframes(
  keyframes: Keyframe[],
  property: KeyframeProperty,
  localTimeSec: number,
  fallbackValue: number
): number {
  const channel = keyframes
    .filter((kf) => kf.property === property)
    .sort((a, b) => a.timeSec - b.timeSec);

  if (channel.length === 0) return fallbackValue;
  const first = channel[0]!;
  if (localTimeSec <= first.timeSec) return first.value;

  const last = channel[channel.length - 1]!;
  if (localTimeSec >= last.timeSec) return last.value;

  for (let i = 0; i < channel.length - 1; i += 1) {
    const start = channel[i]!;
    const end = channel[i + 1]!;
    if (localTimeSec >= start.timeSec && localTimeSec <= end.timeSec) {
      const span = end.timeSec - start.timeSec;
      if (span <= 0) return end.value;
      const progress = applyEasing((localTimeSec - start.timeSec) / span, end.easing);
      return start.value + (end.value - start.value) * progress;
    }
  }

  return fallbackValue;
}

/**
 * Evaluates playback speed multiplier along a VN/CapCut speed ramp curve at normalized position [0..1].
 */
export function evaluateSpeedCurve(curve: SpeedCurveConfig, normalizedPosition: number): number {
  if (curve.mode === 'constant' || curve.points.length === 0) {
    return curve.points[0]?.speed ?? 1;
  }

  const pos = Math.max(0, Math.min(1, normalizedPosition));
  const sorted = [...curve.points].sort((a, b) => a.position - b.position);
  const first = sorted[0]!;
  if (pos <= first.position) return first.speed;

  const last = sorted[sorted.length - 1]!;
  if (pos >= last.position) return last.speed;

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const p0 = sorted[i]!;
    const p1 = sorted[i + 1]!;
    if (pos >= p0.position && pos <= p1.position) {
      const span = p1.position - p0.position;
      if (span <= 0) return p1.speed;
      const t = applyEasing((pos - p0.position) / span, 'easeInOut');
      return Math.round((p0.speed + (p1.speed - p0.speed) * t) * 100) / 100;
    }
  }

  return 1;
}

/**
 * Canva-inspired Magic Resize: adapts normalized overlay positioning and sizing
 * cleanly when switching canvas aspect ratios (e.g. 16:9 YouTube -> 9:16 Reels).
 */
export function computeMagicResizeTransform(
  transform: CanvasTransform,
  fromRatio: AspectRatio,
  toRatio: AspectRatio,
  isOverlayElement = true
): CanvasTransform {
  if (fromRatio === toRatio) return { ...transform };

  const fromPreset = ASPECT_RATIO_PRESETS[fromRatio];
  const toPreset = ASPECT_RATIO_PRESETS[toRatio];
  const ratioScale = fromPreset.ratio / toPreset.ratio;

  if (!isOverlayElement) {
    // Full-frame video/background clips remain centered and cover the new canvas
    return {
      ...transform,
      x: 0.5,
      y: 0.5,
      width: 1,
      height: 1,
    };
  }

  // Clamp overlays within the destination platform's safe-zone margins
  const safeMinX = toPreset.safeZones.leftPct / 100;
  const safeMaxX = 1 - toPreset.safeZones.rightPct / 100;
  const safeMinY = toPreset.safeZones.topPct / 100;
  const safeMaxY = 1 - toPreset.safeZones.bottomPct / 100;

  const adaptedWidth = Math.max(0.15, Math.min(safeMaxX - safeMinX, transform.width * Math.sqrt(ratioScale)));
  const adaptedHeight = Math.max(0.08, Math.min(safeMaxY - safeMinY, transform.height / Math.sqrt(ratioScale)));

  return {
    ...transform,
    x: Math.max(safeMinX + adaptedWidth / 2, Math.min(safeMaxX - adaptedWidth / 2, transform.x)),
    y: Math.max(safeMinY + adaptedHeight / 2, Math.min(safeMaxY - adaptedHeight / 2, transform.y)),
    width: Math.round(adaptedWidth * 1000) / 1000,
    height: Math.round(adaptedHeight * 1000) / 1000,
  };
}

/**
 * Computes total effective timeline duration across all tracks.
 */
export function calculateTimelineDuration(tracks: TimelineTrack[]): number {
  let maxEnd = 0;
  for (const track of tracks) {
    for (const clip of track.clips) {
      const end = clip.startTimeSec + clip.durationSec;
      if (end > maxEnd) maxEnd = end;
    }
  }
  return Math.round(maxEnd * 100) / 100;
}

import type { CaptionStyleId } from './user';

export type TrackType =
  | 'video'
  | 'broll_overlay'
  | 'text_caption'
  | 'voiceover'
  | 'music_sfx'
  | 'adjustment';

export type ClipKind =
  | 'video'
  | 'image'
  | 'text'
  | 'caption'
  | 'shape'
  | 'sticker'
  | 'voiceover'
  | 'music'
  | 'sfx'
  | 'adjustment';

export type EasingType =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'cubicBezier';

export type KeyframeProperty =
  | 'x'
  | 'y'
  | 'scaleX'
  | 'scaleY'
  | 'rotation'
  | 'opacity'
  | 'volume'
  | 'cropTop'
  | 'cropRight'
  | 'cropBottom'
  | 'cropLeft';

export interface Keyframe {
  id: string;
  /** Time offset in seconds relative to clip start */
  timeSec: number;
  property: KeyframeProperty;
  value: number;
  easing: EasingType;
  bezier?: [number, number, number, number];
}

export type SpeedCurvePreset =
  | 'none'
  | 'montage'
  | 'hero'
  | 'bullet'
  | 'jump_cut'
  | 'flash_in'
  | 'flash_out'
  | 'custom';

export interface SpeedCurvePoint {
  /** Normalized horizontal position along clip duration [0..1] */
  position: number;
  /** Playback speed multiplier at this point (0.1x – 10x) */
  speed: number;
}

export interface SpeedCurveConfig {
  mode: 'constant' | 'curve';
  preset: SpeedCurvePreset;
  points: SpeedCurvePoint[];
  opticalFlow: boolean;
  keepAudioPitch: boolean;
}

export interface ColorGradeConfig {
  lutId?: string;
  lutIntensity: number; // 0..100
  exposure: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  hueShift?: number; // -180..180
  blurPx?: number; // 0..30 (Gaussian blur)
  temperature: number; // -100..100
  tint: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  vignette: number; // 0..100
  sharpen: number; // 0..100
}

export interface LayerEffectsConfig {
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  strokeEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
}

export interface DrawStrokePoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface DrawStroke {
  id: string;
  color: string;
  width: number;
  opacity: number;
  eraser?: boolean;
  points: DrawStrokePoint[];
}

export interface ChromaKeyConfig {
  enabled: boolean;
  keyColor: string; // Hex e.g. #00B140
  intensity: number; // 0..100
  smoothness: number; // 0..100
  spillSuppression: number; // 0..100
}

export type MaskShapeType =
  | 'none'
  | 'linear'
  | 'mirror'
  | 'radial'
  | 'rectangle'
  | 'ellipse'
  | 'ai_subject';

export interface MaskConfig {
  type: MaskShapeType;
  centerX: number; // Normalized 0..1
  centerY: number; // Normalized 0..1
  width: number; // Normalized 0..1
  height: number; // Normalized 0..1
  rotation: number; // Degrees
  feather: number; // 0..100
  invert: boolean;
}

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft_light'
  | 'difference'
  | 'color_dodge';

export type TransitionType =
  | 'none'
  | 'cut'
  | 'cross_dissolve'
  | 'dip_to_black'
  | 'dip_to_white'
  | 'slide_left'
  | 'slide_right'
  | 'slide_up'
  | 'slide_down'
  | 'whip_pan'
  | 'zoom_in'
  | 'zoom_out'
  | 'wipe'
  | 'blur_dissolve';

export interface TransitionConfig {
  type: TransitionType;
  durationSec: number;
  easing: EasingType;
}

export type OverlayAnimationType =
  | 'none'
  | 'fade'
  | 'slide_up'
  | 'slide_down'
  | 'slide_left'
  | 'slide_right'
  | 'scale_pop'
  | 'typewriter'
  | 'blur_in'
  | 'subtle_float';

export interface CanvasTransform {
  /** Normalized canvas coordinates (0.5 = centered) for aspect-ratio independence */
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number; // 0..1
  flipX: boolean;
  flipY: boolean;
  zIndex: number;
  anchorX: number;
  anchorY: number;
}

export interface TextOverlayConfig {
  content: string;
  translatedContent?: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700 | 800;
  color: string;
  backgroundColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  borderRadius?: number;
  paddingX?: number;
  paddingY?: number;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  captionStyle?: CaptionStyleId;
  highlightColor?: string; // Used in karaoke_highlight caption style
  animationIn: OverlayAnimationType;
  animationOut: OverlayAnimationType;
  animationDurationSec: number;
}

export type ShapeType =
  | 'rectangle'
  | 'rounded_rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'badge'
  | 'lower_third'
  | 'progress_bar';

export interface ShapeOverlayConfig {
  shapeType: ShapeType;
  fillColor: string;
  strokeColor?: string;
  strokeWidth: number;
  cornerRadius: number;
  animationIn: OverlayAnimationType;
  animationOut: OverlayAnimationType;
}

export interface AudioClipConfig {
  volume: number; // 0..2 (1 = 100%, 2 = +6dB)
  muted: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  pitchSemitones: number;
  /** Descript / Resolve Studio Sound voice enhancement */
  studioSound: boolean;
  noiseReduction: number; // 0..100
  dialogueLeveler: boolean;
  /** VN / Canva beat markers in seconds relative to clip start */
  beatMarkers: number[];
  /** Downsampled normalized peaks [0..1] for fast 60fps waveform rendering */
  waveformPeaks?: number[];
}

export interface AutoDuckingConfig {
  enabled: boolean;
  triggerTrackTypes: TrackType[];
  reductionDb: number; // e.g. -14
  attackMs: number;
  releaseMs: number;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  kind: ClipKind;
  name: string;
  sceneId?: string;
  assetId?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  /** Position on the master timeline in seconds */
  startTimeSec: number;
  /** Effective duration on the timeline in seconds */
  durationSec: number;
  /** Source trim in/out points in seconds */
  sourceInSec: number;
  sourceOutSec: number;
  /** Constant speed multiplier (0.25x – 4x) when speedCurve.mode === 'constant' */
  speed: number;
  speedCurve?: SpeedCurveConfig;
  transform: CanvasTransform;
  keyframes: Keyframe[];
  colorGrade?: ColorGradeConfig;
  layerEffects?: LayerEffectsConfig;
  drawStrokes?: DrawStroke[];
  chromaKey?: ChromaKeyConfig;
  mask?: MaskConfig;
  blendMode: BlendMode;
  transitionIn?: TransitionConfig;
  transitionOut?: TransitionConfig;
  text?: TextOverlayConfig;
  shape?: ShapeOverlayConfig;
  audio?: AudioClipConfig;
  frozen?: boolean;
  reversed?: boolean;
  crop?: {
    top: number; // Normalized 0..0.45
    right: number;
    bottom: number;
    left: number;
  };
  animation?: {
    inType: OverlayAnimationType;
    outType: OverlayAnimationType;
    durationSec: number;
  };
  compoundGroupId?: string;
  locked?: boolean;
}

export interface TimelineTrack {
  id: string;
  type: TrackType;
  name: string;
  order: number;
  height: number;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  hidden: boolean;
  volume: number;
  autoDucking?: AutoDuckingConfig;
  clips: TimelineClip[];
}

export interface TimelineMarker {
  id: string;
  timeSec: number;
  label: string;
  type: 'chapter' | 'beat' | 'note' | 'cut_suggestion';
  color?: string;
}

export interface TimelineState {
  durationSec: number;
  zoomPixelsPerSec: number;
  rippleEditEnabled: boolean;
  magneticSnapping: boolean;
  beatSnapEnabled: boolean;
  tracks: TimelineTrack[];
  markers: TimelineMarker[];
}

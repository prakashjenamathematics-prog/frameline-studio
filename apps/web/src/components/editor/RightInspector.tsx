import {
  type BlendMode,
  LUT_PRESETS,
  type MaskShapeType,
  type OverlayAnimationType,
  SPEED_CURVE_PRESETS,
  type SpeedCurvePreset,
  TRANSITION_PRESETS,
  type TransitionType,
} from '@frameline/shared';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  Diamond,
  Gauge,
  History,
  Layers,
  Lock,
  Music2,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';

type RightPanelTab = 'layers' | 'transform' | 'color' | 'speed' | 'history';

const BLEND_MODES: BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'soft_light',
  'difference',
  'color_dodge',
];

export function RightInspector() {
  const {
    activeProject,
    selectedClipId,
    undoStack,
    redoStack,
    historyLabels,
    redoHistoryLabels,
    selectClip,
    updateClip,
    duplicateClip,
    rippleDeleteClip,
    reorderClipZIndex,
    addTextOverlay,
    addAdjustmentLayer,
    addKeyframeAtPlayhead,
    setClipBlendMode,
    toggleReverseClip,
    alignClipOnCanvas,
    extractAudioFromClip,
    applyTransitionToAll,
    jumpToHistoryIndex,
    setCanvasTool,
  } = useStudioStore();

  const [tab, setTab] = useState<RightPanelTab>('layers');

  const stackedLayers = useMemo(() => {
    if (!activeProject) return [];
    return activeProject.timeline.tracks
      .flatMap((t) =>
        t.clips.map((c) => ({
          clip: c,
          trackName: t.name,
          trackType: t.type,
        }))
      )
      .sort((a, b) => b.clip.transform.zIndex - a.clip.transform.zIndex);
  }, [activeProject]);

  const selectedClip = useMemo(() => {
    if (!activeProject || !selectedClipId) return null;
    for (const track of activeProject.timeline.tracks) {
      const clip = track.clips.find((c) => c.id === selectedClipId);
      if (clip) return clip;
    }
    return null;
  }, [activeProject, selectedClipId]);

  if (!activeProject) return null;

  const grade = selectedClip?.colorGrade ?? {
    lutIntensity: 100,
    exposure: 0,
    contrast: 0,
    saturation: 0,
    hueShift: 0,
    blurPx: 0,
    temperature: 0,
    tint: 0,
    highlights: 0,
    shadows: 0,
    vignette: 0,
    sharpen: 0,
  };

  const fx = selectedClip?.layerEffects ?? {
    shadowEnabled: false,
    shadowColor: 'rgba(0,0,0,0.6)',
    shadowBlur: 16,
    shadowOffsetX: 0,
    shadowOffsetY: 8,
    strokeEnabled: false,
    strokeColor: '#FFFFFF',
    strokeWidth: 2,
    cornerRadius: 6,
  };

  const railButtons: { id: RightPanelTab; label: string; icon: typeof Layers }[] = [
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'transform', label: 'Properties', icon: Sliders },
    { id: 'color', label: 'Adjustments & Filters', icon: Palette },
    { id: 'speed', label: 'Speed & Audio', icon: Gauge },
    { id: 'history', label: 'History', icon: History },
  ];

  const allHistoryLabels = [
    'Opened Project',
    ...historyLabels,
    ...(redoHistoryLabels.length > 0 ? [...redoHistoryLabels].reverse() : []),
  ];

  return (
    <aside className="w-80 border-l border-studio-border bg-studio-surface flex shrink-0 overflow-hidden">
      {/* Main Active Panel Body */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Panel Title Header */}
        <div className="h-9 px-3 border-b border-studio-border flex items-center justify-between shrink-0">
          <span className="text-xs font-semibold">
            {railButtons.find((r) => r.id === tab)?.label}
          </span>
          {selectedClip && (
            <span className="text-[10px] font-timecode text-studio-muted truncate max-w-[130px]">
              {selectedClip.name}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-3 text-xs">
          {/* TAB 1: PHOTOSHOP LAYERS PANEL */}
          {tab === 'layers' && (
            <div className="space-y-2.5">
              {/* Layer Action Bar */}
              <div className="flex items-center justify-between gap-1 pb-2 border-b border-studio-borderSubtle">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => addTextOverlay('Text Layer', 'Headline')}
                    className="px-2 py-1 text-[10px] font-medium bg-studio-bg hover:border-studio-blue border border-studio-border rounded"
                    title="Add New Text Layer"
                  >
                    + Text
                  </button>
                  <button
                    type="button"
                    onClick={() => addAdjustmentLayer()}
                    className="px-2 py-1 text-[10px] font-medium bg-studio-bg hover:border-studio-blue border border-studio-border rounded"
                    title="Add Adjustment Layer"
                  >
                    + Adj
                  </button>
                  <button
                    type="button"
                    onClick={() => setCanvasTool('mask')}
                    className="px-2 py-1 text-[10px] font-medium bg-studio-bg hover:border-studio-blue border border-studio-border rounded"
                    title="Mask Tool"
                  >
                    Mask
                  </button>
                </div>

                {selectedClip && (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => reorderClipZIndex(selectedClip.id, 'up')}
                      className="p-1 text-studio-secondary hover:text-studio-text"
                      title="Bring Forward"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderClipZIndex(selectedClip.id, 'down')}
                      className="p-1 text-studio-secondary hover:text-studio-text"
                      title="Send Backward"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateClip(selectedClip.id)}
                      className="p-1 text-studio-secondary hover:text-studio-text"
                      title="Duplicate Layer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rippleDeleteClip(selectedClip.id)}
                      className="p-1 text-red-400 hover:text-red-300"
                      title="Delete Layer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Blend + Opacity Strip (Photoshop Layers header) */}
              {selectedClip && (
                <div className="grid grid-cols-2 gap-2 pb-2 border-b border-studio-borderSubtle">
                  <select
                    aria-label="Blend Mode"
                    value={selectedClip.blendMode}
                    onChange={(e) => setClipBlendMode(selectedClip.id, e.target.value as BlendMode)}
                    className="px-2 py-1 text-[11px] bg-studio-bg border border-studio-border rounded capitalize"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-studio-muted">Op</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedClip.transform.opacity}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: { ...c.transform, opacity: Number(e.target.value) },
                        }))
                      }
                      className="flex-1 accent-studio-blue"
                    />
                    <span className="font-timecode text-[10px] w-7 text-right">
                      {Math.round(selectedClip.transform.opacity * 100)}%
                    </span>
                  </div>
                </div>
              )}

              {/* Layer Stack */}
              <div className="space-y-1">
                {stackedLayers.length === 0 ? (
                  <p className="text-[11px] text-studio-secondary text-center py-6">
                    Add media, text, shapes, or scenes to inspect layers.
                  </p>
                ) : (
                  stackedLayers.map(({ clip, trackName }) => {
                    const isSelected = clip.id === selectedClipId;
                    return (
                      <div
                        key={clip.id}
                        onClick={() => selectClip(clip.id, clip.trackId)}
                        className={`px-2 py-1.5 rounded border flex items-center gap-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-studio-panel border-studio-blue'
                            : 'bg-studio-bg border-studio-border hover:border-studio-muted'
                        }`}
                      >
                        <div className="w-7 h-5 rounded bg-studio-surface border border-studio-border flex items-center justify-center text-[9px] uppercase font-timecode text-studio-secondary shrink-0">
                          {clip.kind.slice(0, 3)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium truncate">{clip.name}</div>
                          <div className="text-[9px] text-studio-muted truncate">
                            {trackName} · z{clip.transform.zIndex} · {clip.blendMode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateClip(clip.id, (c) => ({ ...c, locked: !c.locked }));
                          }}
                          className="p-1 text-studio-muted hover:text-studio-text"
                          title={clip.locked ? 'Unlock Layer' : 'Lock Layer'}
                        >
                          {clip.locked ? (
                            <Lock className="w-3 h-3 text-amber-400" />
                          ) : (
                            <Unlock className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: PROPERTIES / TRANSFORM / ANIMATION / TRANSITIONS */}
          {tab === 'transform' &&
            (!selectedClip ? (
              <p className="text-[11px] text-studio-secondary text-center py-8">
                Select any layer on the canvas, Layers stack, or timeline.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedClip.text && (
                  <div className="space-y-1.5 pb-2.5 border-b border-studio-borderSubtle">
                    <label className="text-[11px] font-medium text-studio-secondary">
                      Text Content
                    </label>
                    <textarea
                      rows={2}
                      value={selectedClip.text.content}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          text: c.text ? { ...c.text, content: e.target.value } : c.text,
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs bg-studio-bg border border-studio-border rounded"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-studio-muted">Color</span>
                        <input
                          type="color"
                          value={selectedClip.text.color}
                          onChange={(e) =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              text: c.text ? { ...c.text, color: e.target.value } : c.text,
                            }))
                          }
                          className="w-full h-7 bg-studio-bg border border-studio-border rounded"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-studio-muted">Font Size</span>
                        <input
                          type="number"
                          min={14}
                          max={96}
                          value={selectedClip.text.fontSize}
                          onChange={(e) =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              text: c.text
                                ? { ...c.text, fontSize: Number(e.target.value) || 32 }
                                : c.text,
                            }))
                          }
                          className="w-full px-2 py-1 font-timecode bg-studio-bg border border-studio-border rounded"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* 6-Way Photoshop Align */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-studio-secondary">Align</span>
                  <div className="grid grid-cols-6 gap-1">
                    {(
                      [
                        { id: 'left', icon: AlignStartHorizontal, title: 'Align Left' },
                        { id: 'center', icon: AlignCenterHorizontal, title: 'Align Center H' },
                        { id: 'right', icon: AlignEndHorizontal, title: 'Align Right' },
                        { id: 'top', icon: AlignStartVertical, title: 'Align Top' },
                        { id: 'middle', icon: AlignCenterVertical, title: 'Align Middle V' },
                        { id: 'bottom', icon: AlignEndVertical, title: 'Align Bottom' },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => alignClipOnCanvas(selectedClip.id, btn.id)}
                          className="p-1.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue flex justify-center"
                          title={btn.title}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Transform + Keyframes */}
                <div className="space-y-2 pt-2 border-t border-studio-borderSubtle">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-studio-secondary">
                      Transform &amp; Keyframe
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addKeyframeAtPlayhead(selectedClip.id, 'scaleX', selectedClip.transform.scaleX)
                      }
                      className="px-2 py-0.5 text-[10px] bg-studio-panel hover:border-studio-blue border border-studio-border rounded flex items-center gap-1"
                    >
                      <Diamond className="w-3 h-3 text-studio-blue" /> Add Keyframe
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-studio-secondary">Scale</span>
                      <span className="font-timecode">{selectedClip.transform.scaleX.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={2.5}
                      step={0.05}
                      value={selectedClip.transform.scaleX}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: { ...c.transform, scaleX: val, scaleY: val },
                        }));
                      }}
                      className="w-full accent-studio-blue"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-studio-secondary">Rotation</span>
                      <span className="font-timecode">{selectedClip.transform.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={selectedClip.transform.rotation}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          transform: { ...c.transform, rotation: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-studio-blue"
                    />
                  </label>
                </div>

                {/* CapCut Clip In / Out Animations */}
                <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
                  <span className="text-[11px] font-medium text-studio-secondary block">
                    In / Out Animation
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="In Animation"
                      value={selectedClip.animation?.inType ?? 'none'}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          animation: {
                            inType: e.target.value as OverlayAnimationType,
                            outType: c.animation?.outType ?? 'none',
                            durationSec: c.animation?.durationSec ?? 0.5,
                          },
                        }))
                      }
                      className="px-2 py-1 text-[11px] bg-studio-bg border border-studio-border rounded"
                    >
                      <option value="none">In: None</option>
                      <option value="fade">In: Fade</option>
                      <option value="scale_pop">In: Pop Zoom</option>
                      <option value="slide_up">In: Slide Up</option>
                    </select>

                    <select
                      aria-label="Out Animation"
                      value={selectedClip.animation?.outType ?? 'none'}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          animation: {
                            inType: c.animation?.inType ?? 'none',
                            outType: e.target.value as OverlayAnimationType,
                            durationSec: c.animation?.durationSec ?? 0.5,
                          },
                        }))
                      }
                      className="px-2 py-1 text-[11px] bg-studio-bg border border-studio-border rounded"
                    >
                      <option value="none">Out: None</option>
                      <option value="fade">Out: Fade</option>
                    </select>
                  </div>
                </div>

                {/* Layer Effects */}
                <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
                  <span className="text-[11px] font-medium text-studio-secondary block">
                    Layer Style (Shadow &amp; Stroke)
                  </span>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={fx.shadowEnabled}
                        onChange={(e) =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            layerEffects: { ...fx, shadowEnabled: e.target.checked },
                          }))
                        }
                      />
                      Drop Shadow
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={fx.strokeEnabled}
                        onChange={(e) =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            layerEffects: { ...fx, strokeEnabled: e.target.checked },
                          }))
                        }
                      />
                      Border Stroke
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-studio-secondary">Corner Radius</span>
                      <span className="font-timecode">{fx.cornerRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={48}
                      value={fx.cornerRadius}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          layerEffects: { ...fx, cornerRadius: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-studio-blue"
                    />
                  </label>
                </div>

                {/* Mask & Transitions */}
                <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
                  <span className="text-[11px] font-medium text-studio-secondary block">
                    Mask Shape
                  </span>
                  <select
                    value={selectedClip.mask?.type ?? 'none'}
                    onChange={(e) =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        mask: {
                          type: e.target.value as MaskShapeType,
                          centerX: c.mask?.centerX ?? 0.5,
                          centerY: c.mask?.centerY ?? 0.5,
                          width: c.mask?.width ?? 0.72,
                          height: c.mask?.height ?? 0.72,
                          rotation: c.mask?.rotation ?? 0,
                          feather: c.mask?.feather ?? 10,
                          invert: c.mask?.invert ?? false,
                        },
                      }))
                    }
                    className="w-full px-2 py-1 text-xs bg-studio-bg border border-studio-border rounded capitalize"
                  >
                    {(['none', 'rectangle', 'ellipse', 'radial', 'linear', 'mirror'] as MaskShapeType[]).map(
                      (mType) => (
                        <option key={mType} value={mType}>
                          {mType}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="pt-2 border-t border-studio-borderSubtle space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-studio-secondary">
                      Transition In
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        applyTransitionToAll(selectedClip.transitionIn?.type ?? 'cross_dissolve', 0.5)
                      }
                      className="text-[10px] text-studio-blue hover:underline"
                    >
                      Apply to All
                    </button>
                  </div>
                  <select
                    value={selectedClip.transitionIn?.type ?? 'none'}
                    onChange={(e) =>
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        transitionIn: {
                          type: e.target.value as TransitionType,
                          durationSec: 0.5,
                          easing: 'easeInOut',
                        },
                      }))
                    }
                    className="w-full px-2 py-1 text-xs bg-studio-bg border border-studio-border rounded"
                  >
                    {TRANSITION_PRESETS.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}

          {/* TAB 3: PHOTOSHOP ADJUSTMENTS, FILTERS & CHROMA KEY */}
          {tab === 'color' &&
            (!selectedClip ? (
              <p className="text-[11px] text-studio-secondary text-center py-8">
                Select a video, photo, or adjustment clip to tune colors and filters.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-studio-secondary">
                    Adjustments
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          colorGrade: {
                            ...grade,
                            exposure: 8,
                            contrast: 14,
                            saturation: 12,
                            sharpen: 15,
                          },
                        }))
                      }
                      className="px-2 py-0.5 text-[10px] bg-studio-bg border border-studio-border hover:border-studio-blue rounded"
                    >
                      Auto Tone
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          colorGrade: {
                            lutIntensity: 100,
                            exposure: 0,
                            contrast: 0,
                            saturation: 0,
                            temperature: 0,
                            tint: 0,
                            highlights: 0,
                            shadows: 0,
                            vignette: 0,
                            sharpen: 0,
                            hueShift: 0,
                            blurPx: 0,
                          },
                        }))
                      }
                      className="px-2 py-0.5 text-[10px] text-studio-muted hover:text-studio-text"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {(
                  [
                    { key: 'exposure', label: 'Exposure', min: -80, max: 80 },
                    { key: 'contrast', label: 'Contrast', min: -80, max: 80 },
                    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                    { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
                    { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
                    { key: 'temperature', label: 'Warmth / Temp', min: -80, max: 80 },
                    { key: 'hueShift', label: 'Hue', min: -180, max: 180 },
                    { key: 'blurPx', label: 'Gaussian Blur', min: 0, max: 24 },
                    { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                  ] as const
                ).map((slider) => (
                  <label key={slider.key} className="block space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-studio-secondary">{slider.label}</span>
                      <span className="font-timecode">{grade[slider.key] ?? 0}</span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={grade[slider.key] ?? 0}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          colorGrade: { ...grade, [slider.key]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-studio-blue"
                    />
                  </label>
                ))}

                <div className="space-y-1.5 pt-2 border-t border-studio-borderSubtle">
                  <span className="text-[11px] font-medium text-studio-secondary">
                    Filters &amp; LUTs
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LUT_PRESETS.map((lut) => {
                      const active = selectedClip.colorGrade?.lutId === lut.id;
                      return (
                        <button
                          key={lut.id}
                          type="button"
                          onClick={() =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              colorGrade: {
                                ...lut.grade,
                                lutId: lut.id,
                                lutIntensity: 100,
                                hueShift: 0,
                                blurPx: 0,
                              },
                            }))
                          }
                          className={`p-2 text-left rounded border text-[11px] ${
                            active
                              ? 'bg-studio-panel border-studio-blue text-studio-text'
                              : 'bg-studio-bg border-studio-border text-studio-secondary'
                          }`}
                        >
                          {lut.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Chroma Key */}
                <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[11px] font-medium text-studio-secondary">
                      Chroma Key (Green Screen)
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedClip.chromaKey?.enabled ?? false}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          chromaKey: {
                            enabled: e.target.checked,
                            keyColor: c.chromaKey?.keyColor ?? '#00B140',
                            intensity: c.chromaKey?.intensity ?? 35,
                            smoothness: c.chromaKey?.smoothness ?? 20,
                            spillSuppression: c.chromaKey?.spillSuppression ?? 30,
                          },
                        }))
                      }
                    />
                  </label>
                  {selectedClip.chromaKey?.enabled && (
                    <div className="space-y-2">
                      <label className="flex items-center justify-between text-[11px]">
                        <span className="text-studio-muted">Key Color</span>
                        <input
                          type="color"
                          value={selectedClip.chromaKey.keyColor}
                          onChange={(e) =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              chromaKey: { ...c.chromaKey!, keyColor: e.target.value },
                            }))
                          }
                          className="w-8 h-6 bg-studio-bg border border-studio-border rounded"
                        />
                      </label>
                      <label className="block space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-studio-muted">Strength</span>
                          <span className="font-timecode">{selectedClip.chromaKey.intensity}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={selectedClip.chromaKey.intensity}
                          onChange={(e) =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              chromaKey: { ...c.chromaKey!, intensity: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-studio-blue"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            ))}

          {/* TAB 4: VN SPEED CURVES + CAPCUT AUDIO MIXER */}
          {tab === 'speed' &&
            (!selectedClip ? (
              <p className="text-[11px] text-studio-secondary text-center py-8">
                Select a video or audio clip to edit Speed Curves, Reverse, and Audio.
              </p>
            ) : (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-studio-secondary">Speed</span>
                    <span className="font-timecode">{selectedClip.speed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.25}
                    value={selectedClip.speed}
                    onChange={(e) => {
                      const nextSpeed = Number(e.target.value);
                      updateClip(selectedClip.id, (c) => ({
                        ...c,
                        speed: nextSpeed,
                        durationSec: Math.max(
                          0.5,
                          Math.round(((c.sourceOutSec - c.sourceInSec) / nextSpeed) * 100) / 100
                        ),
                      }));
                    }}
                    className="w-full accent-studio-blue"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleReverseClip(selectedClip.id)}
                    className={`py-1.5 px-2 rounded border text-[11px] flex items-center justify-center gap-1 ${
                      selectedClip.reversed
                        ? 'bg-studio-blue text-white border-studio-blue'
                        : 'bg-studio-bg border-studio-border text-studio-secondary'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" /> Reverse
                  </button>
                  <button
                    type="button"
                    onClick={() => extractAudioFromClip(selectedClip.id)}
                    className="py-1.5 px-2 rounded border border-studio-border bg-studio-bg hover:border-studio-blue text-[11px] flex items-center justify-center gap-1 text-studio-secondary"
                  >
                    <Music2 className="w-3 h-3" /> Extract Audio
                  </button>
                </div>

                {selectedClip.speedCurve && selectedClip.speedCurve.points.length > 1 && (
                  <div className="p-2 bg-studio-bg border border-studio-border rounded-lg space-y-1">
                    <div className="text-[10px] text-studio-muted">
                      Curve ({selectedClip.speedCurve.preset})
                    </div>
                    <svg viewBox="0 0 200 60" className="w-full h-14">
                      <line x1="0" y1="42" x2="200" y2="42" stroke="#2E2E35" strokeDasharray="3 3" />
                      <polyline
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="2.2"
                        points={selectedClip.speedCurve.points
                          .map((p) => {
                            const x = Math.round(p.position * 190) + 5;
                            const y = Math.max(6, Math.min(54, Math.round(54 - (p.speed / 3.5) * 44)));
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                    </svg>
                  </div>
                )}

                <div className="space-y-1.5 pt-2 border-t border-studio-borderSubtle">
                  <span className="text-[11px] font-medium text-studio-secondary">
                    Speed Curves (VN)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(SPEED_CURVE_PRESETS) as SpeedCurvePreset[]).map((presetId) => {
                      const preset = SPEED_CURVE_PRESETS[presetId];
                      const isActive = selectedClip.speedCurve?.preset === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() =>
                            updateClip(selectedClip.id, (c) => ({
                              ...c,
                              speedCurve: {
                                mode: presetId === 'none' ? 'constant' : 'curve',
                                preset: presetId,
                                points: preset.points,
                                opticalFlow: true,
                                keepAudioPitch: true,
                              },
                            }))
                          }
                          className={`p-1.5 text-left rounded border text-[11px] ${
                            isActive
                              ? 'bg-studio-panel border-studio-blue text-studio-text'
                              : 'bg-studio-bg border-studio-border text-studio-secondary'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Audio Controls */}
                <div className="pt-2 border-t border-studio-borderSubtle space-y-2.5">
                  <span className="text-[11px] font-medium text-studio-secondary block">
                    Audio Mixer
                  </span>
                  <label className="block space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-studio-secondary">Volume</span>
                      <span className="font-timecode">
                        {Math.round((selectedClip.audio?.volume ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={selectedClip.audio?.volume ?? 1}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          audio: {
                            volume: Number(e.target.value),
                            muted: c.audio?.muted ?? false,
                            fadeInSec: c.audio?.fadeInSec ?? 0.1,
                            fadeOutSec: c.audio?.fadeOutSec ?? 0.1,
                            pitchSemitones: c.audio?.pitchSemitones ?? 0,
                            studioSound: c.audio?.studioSound ?? true,
                            noiseReduction: c.audio?.noiseReduction ?? 35,
                            dialogueLeveler: c.audio?.dialogueLeveler ?? true,
                            beatMarkers: c.audio?.beatMarkers ?? [],
                            waveformPeaks: c.audio?.waveformPeaks,
                          },
                        }))
                      }
                      className="w-full accent-studio-blue"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-studio-muted">Fade In</span>
                        <span className="font-timecode">
                          {(selectedClip.audio?.fadeInSec ?? 0.1).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.1}
                        value={selectedClip.audio?.fadeInSec ?? 0.1}
                        onChange={(e) =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            audio: {
                              volume: c.audio?.volume ?? 1,
                              muted: c.audio?.muted ?? false,
                              fadeInSec: Number(e.target.value),
                              fadeOutSec: c.audio?.fadeOutSec ?? 0.1,
                              pitchSemitones: c.audio?.pitchSemitones ?? 0,
                              studioSound: c.audio?.studioSound ?? false,
                              noiseReduction: c.audio?.noiseReduction ?? 35,
                              dialogueLeveler: c.audio?.dialogueLeveler ?? true,
                              beatMarkers: c.audio?.beatMarkers ?? [],
                              waveformPeaks: c.audio?.waveformPeaks,
                            },
                          }))
                        }
                        className="w-full accent-studio-blue"
                      />
                    </label>

                    <label className="block space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-studio-muted">Fade Out</span>
                        <span className="font-timecode">
                          {(selectedClip.audio?.fadeOutSec ?? 0.1).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.1}
                        value={selectedClip.audio?.fadeOutSec ?? 0.1}
                        onChange={(e) =>
                          updateClip(selectedClip.id, (c) => ({
                            ...c,
                            audio: {
                              volume: c.audio?.volume ?? 1,
                              muted: c.audio?.muted ?? false,
                              fadeInSec: c.audio?.fadeInSec ?? 0.1,
                              fadeOutSec: Number(e.target.value),
                              pitchSemitones: c.audio?.pitchSemitones ?? 0,
                              studioSound: c.audio?.studioSound ?? false,
                              noiseReduction: c.audio?.noiseReduction ?? 35,
                              dialogueLeveler: c.audio?.dialogueLeveler ?? true,
                              beatMarkers: c.audio?.beatMarkers ?? [],
                              waveformPeaks: c.audio?.waveformPeaks,
                            },
                          }))
                        }
                        className="w-full accent-studio-blue"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between cursor-pointer text-[11px]">
                    <span className="flex items-center gap-1 text-studio-secondary">
                      <Sparkles className="w-3 h-3 text-studio-blue" /> Clean Voice Audio
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedClip.audio?.studioSound ?? false}
                      onChange={(e) =>
                        updateClip(selectedClip.id, (c) => ({
                          ...c,
                          audio: {
                            volume: c.audio?.volume ?? 1,
                            muted: c.audio?.muted ?? false,
                            fadeInSec: c.audio?.fadeInSec ?? 0.1,
                            fadeOutSec: c.audio?.fadeOutSec ?? 0.1,
                            pitchSemitones: c.audio?.pitchSemitones ?? 0,
                            studioSound: e.target.checked,
                            noiseReduction: c.audio?.noiseReduction ?? 40,
                            dialogueLeveler: c.audio?.dialogueLeveler ?? true,
                            beatMarkers: c.audio?.beatMarkers ?? [],
                            waveformPeaks: c.audio?.waveformPeaks,
                          },
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            ))}

          {/* TAB 5: PHOTOSHOP HISTORY PANEL */}
          {tab === 'history' && (
            <div className="space-y-1">
              <div className="text-[10px] text-studio-muted pb-1.5">
                Click any snapshot to revert or restore edits.
              </div>
              {allHistoryLabels.map((label, idx) => {
                const isCurrent = idx === undoStack.length;
                const isFuture = idx > undoStack.length;
                return (
                  <button
                    key={`${idx}-${label}`}
                    type="button"
                    onClick={() => jumpToHistoryIndex(idx)}
                    className={`w-full px-2.5 py-1.5 rounded text-left text-[11px] flex items-center justify-between border ${
                      isCurrent
                        ? 'bg-studio-blue/15 border-studio-blue text-studio-text font-medium'
                        : isFuture
                        ? 'bg-studio-bg border-studio-borderSubtle text-studio-muted opacity-60 hover:opacity-100'
                        : 'bg-studio-bg border-studio-border text-studio-secondary hover:text-studio-text'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span className="text-[9px] font-timecode">
                      {isCurrent ? 'NOW' : `#${idx + 1}`}
                    </span>
                  </button>
                );
              })}
              {undoStack.length === 0 && redoStack.length === 0 && (
                <div className="text-[10px] text-studio-muted pt-2">
                  No edits recorded in this session yet.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Far-Right Photoshop Panel Icon Rail */}
      <nav
        aria-label="Inspector Panels"
        className="w-10 border-l border-studio-border bg-studio-bg flex flex-col items-center py-2 gap-1.5 shrink-0"
      >
        {railButtons.map((btn) => {
          const Icon = btn.icon;
          const active = tab === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setTab(btn.id)}
              title={btn.label}
              aria-label={btn.label}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                active
                  ? 'bg-studio-panel text-studio-text border border-studio-border'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

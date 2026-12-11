import {
  type BlendMode,
  LUT_PRESETS,
  type MaskShapeType,
  SPEED_CURVE_PRESETS,
  type SpeedCurvePreset,
  TRANSITION_PRESETS,
  type TransitionType,
} from '@frameline/shared';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignStartHorizontal,
  Diamond,
  Gauge,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';

type InspectorTab = 'transform' | 'color' | 'speed' | 'audio';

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
    updateClip,
    addKeyframeAtPlayhead,
    setClipBlendMode,
    toggleReverseClip,
    alignClipOnCanvas,
  } = useStudioStore();
  const [tab, setTab] = useState<InspectorTab>('transform');

  const selectedClip = useMemo(() => {
    if (!activeProject || !selectedClipId) return null;
    for (const track of activeProject.timeline.tracks) {
      const clip = track.clips.find((c) => c.id === selectedClipId);
      if (clip) return clip;
    }
    return null;
  }, [activeProject, selectedClipId]);

  if (!activeProject) return null;

  if (!selectedClip) {
    return (
      <aside className="w-72 border-l border-studio-border bg-studio-surface p-4 flex flex-col justify-center items-center text-center gap-2 shrink-0">
        <Sliders className="w-6 h-6 text-studio-muted" />
        <p className="text-xs font-medium">Layer &amp; Clip Inspector</p>
        <p className="text-[11px] text-studio-secondary">
          Click any layer on the canvas or timeline to adjust Blend Modes, Exposure, Hue, Blur,
          Shadows, Speed, or Audio.
        </p>
      </aside>
    );
  }

  const grade = selectedClip.colorGrade ?? {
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

  const fx = selectedClip.layerEffects ?? {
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

  return (
    <aside className="w-72 border-l border-studio-border bg-studio-surface flex flex-col shrink-0">
      <div className="px-3 py-2.5 border-b border-studio-border">
        <div className="text-xs font-semibold truncate">{selectedClip.name}</div>
        <div className="text-[10px] font-timecode text-studio-secondary">
          {selectedClip.kind.toUpperCase()} · {selectedClip.durationSec.toFixed(2)}s ·{' '}
          {selectedClip.keyframes.length} keyframes
        </div>
      </div>

      {/* Inspector Tabs */}
      <div className="grid grid-cols-4 border-b border-studio-border bg-studio-bg p-1 gap-0.5 text-[10px]">
        {(
          [
            { id: 'transform', label: 'Layer', icon: Sliders },
            { id: 'color', label: 'Photo FX', icon: Palette },
            { id: 'speed', label: 'Speed', icon: Gauge },
            { id: 'audio', label: 'Audio', icon: Volume2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1.5 rounded flex flex-col items-center gap-0.5 ${
                tab === item.id
                  ? 'bg-studio-panel text-studio-text border border-studio-border'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {tab === 'transform' && (
          <div className="space-y-3">
            {selectedClip.text && (
              <div className="space-y-1.5 pb-3 border-b border-studio-borderSubtle">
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
                  className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-studio-muted">Text Color</span>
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
                  <label className="space-y-1">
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

            {/* Canva / Photoshop Quick Alignment */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-studio-secondary">Align Layer</span>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => alignClipOnCanvas(selectedClip.id, 'left')}
                  className="p-1.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue flex justify-center"
                  title="Align Left"
                >
                  <AlignStartHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignClipOnCanvas(selectedClip.id, 'center')}
                  className="p-1.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue flex justify-center"
                  title="Center Horizontally"
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignClipOnCanvas(selectedClip.id, 'right')}
                  className="p-1.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue flex justify-center"
                  title="Align Right"
                >
                  <AlignEndHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignClipOnCanvas(selectedClip.id, 'middle')}
                  className="p-1.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue flex justify-center"
                  title="Center Vertically"
                >
                  <AlignCenterVertical className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Photoshop Blend Mode */}
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-studio-secondary">Blend Mode</span>
              <select
                value={selectedClip.blendMode}
                onChange={(e) => setClipBlendMode(selectedClip.id, e.target.value as BlendMode)}
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded capitalize"
              >
                {BLEND_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-studio-borderSubtle">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-studio-secondary">
                  Position, Scale &amp; Keyframes
                </span>
                <button
                  type="button"
                  onClick={() =>
                    addKeyframeAtPlayhead(selectedClip.id, 'scaleX', selectedClip.transform.scaleX)
                  }
                  className="px-2 py-0.5 text-[10px] bg-studio-panel hover:border-studio-blue border border-studio-border rounded flex items-center gap-1"
                >
                  <Diamond className="w-3 h-3 text-studio-blue" /> Keyframe
                </button>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-studio-secondary">Opacity</span>
                  <span className="font-timecode">
                    {Math.round(selectedClip.transform.opacity * 100)}%
                  </span>
                </div>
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
                  className="w-full accent-studio-blue"
                />
              </label>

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

            {/* Photoshop Layer Effects: Drop Shadow, Border Stroke, Corner Radius */}
            <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
              <span className="text-[11px] font-medium text-studio-secondary block">
                Layer Effects
              </span>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px]">Drop Shadow</span>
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
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px]">Border Stroke</span>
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
              </label>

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

            <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
              <span className="text-[11px] font-medium text-studio-secondary block">
                Photoshop &amp; VN Masking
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
                      width: c.mask?.width ?? 0.7,
                      height: c.mask?.height ?? 0.7,
                      rotation: c.mask?.rotation ?? 0,
                      feather: c.mask?.feather ?? 10,
                      invert: c.mask?.invert ?? false,
                    },
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded capitalize"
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
              <span className="text-[11px] font-medium text-studio-secondary">Transition In</span>
              <select
                value={selectedClip.transitionIn?.type ?? 'none'}
                onChange={(e) =>
                  updateClip(selectedClip.id, (c) => ({
                    ...c,
                    transitionIn: {
                      type: e.target.value as TransitionType,
                      durationSec: 0.4,
                      easing: 'easeInOut',
                    },
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-studio-bg border border-studio-border rounded"
              >
                {TRANSITION_PRESETS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {tab === 'color' && (
          <div className="space-y-3">
            {/* Photoshop Color & Filter Sliders */}
            <div className="space-y-2">
              <span className="text-[11px] font-medium text-studio-secondary block">
                Photo Adjustments
              </span>

              {(
                [
                  { key: 'exposure', label: 'Exposure', min: -80, max: 80 },
                  { key: 'contrast', label: 'Contrast', min: -80, max: 80 },
                  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                  { key: 'temperature', label: 'Warmth / Temp', min: -80, max: 80 },
                  { key: 'hueShift', label: 'Hue Shift', min: -180, max: 180 },
                  { key: 'blurPx', label: 'Gaussian Blur', min: 0, max: 24 },
                  { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                ] as const
              ).map((slider) => (
                <label key={slider.key} className="block space-y-1">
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
            </div>

            <div className="space-y-1.5 pt-2 border-t border-studio-borderSubtle">
              <span className="text-[11px] font-medium text-studio-secondary">Color Presets</span>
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

            {/* Background Cutout / Chroma Key */}
            <div className="pt-2 border-t border-studio-borderSubtle space-y-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px] font-medium text-studio-secondary">
                  Background Cutout (Chroma)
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
                  <label className="block space-y-1">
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
        )}

        {tab === 'speed' && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-studio-secondary">Playback Speed</span>
                <span className="font-timecode">{selectedClip.speed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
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

            <button
              type="button"
              onClick={() => toggleReverseClip(selectedClip.id)}
              className={`w-full py-1.5 px-2.5 rounded border text-[11px] flex items-center justify-center gap-1.5 ${
                selectedClip.reversed
                  ? 'bg-studio-blue text-white border-studio-blue'
                  : 'bg-studio-bg border-studio-border text-studio-secondary'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {selectedClip.reversed ? 'Reversed Playback On' : 'Reverse Clip Playback'}
            </button>

            {selectedClip.speedCurve && selectedClip.speedCurve.points.length > 1 && (
              <div className="p-2 bg-studio-bg border border-studio-border rounded-lg space-y-1">
                <div className="text-[10px] text-studio-muted">
                  Curve Preview ({selectedClip.speedCurve.preset})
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
              <span className="text-[11px] font-medium text-studio-secondary">Speed Curves</span>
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
                      className={`p-2 text-left rounded border text-[11px] ${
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
          </div>
        )}

        {tab === 'audio' && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-studio-secondary">Clip Volume</span>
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

            <label className="flex items-center justify-between pt-2 border-t border-studio-borderSubtle cursor-pointer">
              <span className="text-[11px] flex items-center gap-1 text-studio-secondary">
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

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-studio-secondary">Fade In (s)</span>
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

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-studio-secondary">Fade Out (s)</span>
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

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-studio-secondary">Voice Pitch</span>
                <span className="font-timecode">
                  {selectedClip.audio?.pitchSemitones ?? 0} st
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={selectedClip.audio?.pitchSemitones ?? 0}
                onChange={(e) =>
                  updateClip(selectedClip.id, (c) => ({
                    ...c,
                    audio: {
                      volume: c.audio?.volume ?? 1,
                      muted: c.audio?.muted ?? false,
                      fadeInSec: c.audio?.fadeInSec ?? 0.1,
                      fadeOutSec: c.audio?.fadeOutSec ?? 0.1,
                      pitchSemitones: Number(e.target.value),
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
        )}
      </div>
    </aside>
  );
}

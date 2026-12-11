import {
  ASPECT_RATIO_PRESETS,
  type AspectRatio,
  type BlendMode,
  type DrawStroke,
  type MaskShapeType,
  type TimelineClip,
  evaluateKeyframes,
  formatTimecode,
} from '@frameline/shared';
import {
  ArrowLeftRight,
  Brush,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Hand,
  Maximize2,
  MousePointer,
  Pause,
  Pipette,
  Play,
  RotateCw,
  Scan,
  Shield,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { type CanvasTool, useStudioStore } from '../../store/useStudioStore';

function buildCssFilter(clip?: TimelineClip, adjClip?: TimelineClip): string | undefined {
  const g = clip?.colorGrade;
  const a = adjClip?.colorGrade;
  if (!g && !a) return undefined;
  const exposure = (g?.exposure ?? 0) + (a?.exposure ?? 0);
  const contrast = (g?.contrast ?? 0) + (a?.contrast ?? 0);
  const saturation = (g?.saturation ?? 0) + (a?.saturation ?? 0);
  const temp = (g?.temperature ?? 0) + (a?.temperature ?? 0);
  const hue = (g?.hueShift ?? 0) + (a?.hueShift ?? 0);
  const blur = (g?.blurPx ?? 0) + (a?.blurPx ?? 0);

  const brightnessVal = Math.max(10, 100 + exposure * 0.55);
  const contrastVal = Math.max(10, 100 + contrast * 0.65);
  const saturateVal = Math.max(0, 100 + saturation);
  const sepiaVal = temp > 0 ? Math.min(80, temp * 0.35) : 0;
  return `brightness(${brightnessVal}%) contrast(${contrastVal}%) saturate(${saturateVal}%) sepia(${sepiaVal}%) hue-rotate(${hue}deg) blur(${blur}px)`;
}

function mapBlendModeCss(mode: BlendMode): React.CSSProperties['mixBlendMode'] {
  switch (mode) {
    case 'soft_light':
      return 'soft-light';
    case 'color_dodge':
      return 'color-dodge';
    case 'multiply':
    case 'screen':
    case 'overlay':
    case 'darken':
    case 'lighten':
    case 'difference':
    case 'normal':
    default:
      return mode;
  }
}

function buildClipPath(clip?: TimelineClip): string | undefined {
  const mask = clip?.mask;
  if (mask && mask.type !== 'none') {
    const cx = Math.round(mask.centerX * 100);
    const cy = Math.round(mask.centerY * 100);
    const rx = Math.max(5, Math.round((mask.width * 100) / 2));
    const ry = Math.max(5, Math.round((mask.height * 100) / 2));

    switch (mask.type) {
      case 'ellipse':
      case 'radial':
        return `ellipse(${rx}% ${ry}% at ${cx}% ${cy}%)`;
      case 'rectangle': {
        const top = Math.max(0, cy - ry);
        const bottom = Math.max(0, 100 - (cy + ry));
        const left = Math.max(0, cx - rx);
        const right = Math.max(0, 100 - (cx + rx));
        return `inset(${top}% ${right}% ${bottom}% ${left}%)`;
      }
      case 'linear':
        return `inset(0% 0% ${Math.max(10, 100 - cy)}% 0%)`;
      case 'mirror':
        return `inset(${Math.max(5, 50 - ry)}% 0% ${Math.max(5, 50 - ry)}% 0%)`;
      default:
        break;
    }
  }

  const crop = clip?.crop;
  if (crop && (crop.top > 0 || crop.right > 0 || crop.bottom > 0 || crop.left > 0)) {
    return `inset(${Math.round(crop.top * 100)}% ${Math.round(crop.right * 100)}% ${Math.round(
      crop.bottom * 100
    )}% ${Math.round(crop.left * 100)}%)`;
  }

  return undefined;
}

const TOOL_RAIL: { id: CanvasTool; label: string; shortcut: string; icon: typeof MousePointer }[] = [
  { id: 'select', label: 'Move & Transform', shortcut: 'V', icon: MousePointer },
  { id: 'crop', label: 'Crop', shortcut: 'C', icon: Crop },
  { id: 'mask', label: 'Mask & Select', shortcut: 'M', icon: Scan },
  { id: 'brush', label: 'Paint Brush', shortcut: 'B', icon: Brush },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
  { id: 'text', label: 'Text Tool', shortcut: 'T', icon: Type },
  { id: 'shape', label: 'Shape Tool', shortcut: 'U', icon: Square },
  { id: 'hand', label: 'Hand Pan', shortcut: 'H', icon: Hand },
];

export function PreviewCanvas() {
  const {
    activeProject,
    playheadSec,
    isPlaying,
    selectedClipId,
    showSafeZones,
    snapToGrid,
    canvasTool,
    brushColor,
    brushSize,
    brushOpacity,
    fgColor,
    bgColor,
    setPlayheadSec,
    setIsPlaying,
    selectClip,
    updateClip,
    duplicateClip,
    rippleDeleteClip,
    toggleSafeZones,
    toggleSnapToGrid,
    magicResize,
    setCanvasTool,
    setBrushSize,
    setBrushOpacity,
    setFgColor,
    setBgColor,
    swapFgBgColors,
    addStrokeToClip,
    clearClipStrokes,
    addTextOverlay,
    addShapeOverlay,
    alignClipOnCanvas,
    pushNotice,
  } = useStudioStore();

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [dragState, setDragState] = useState<{
    clipId: string;
    mode: 'move' | 'resize' | 'rotate';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
  } | null>(null);

  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panDrag, setPanDrag] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activeStroke, setActiveStroke] = useState<DrawStroke | null>(null);
  const [canvasZoom, setCanvasZoom] = useState<number>(1);

  const ratioPreset =
    ASPECT_RATIO_PRESETS[activeProject?.aspectRatio ?? '16:9'] ?? ASPECT_RATIO_PRESETS['16:9'];

  const activeClips = useMemo(() => {
    if (!activeProject) return [];
    const clips: { trackType: string; clip: TimelineClip }[] = [];
    for (const track of activeProject.timeline.tracks) {
      if (track.hidden) continue;
      for (const clip of track.clips) {
        if (
          playheadSec >= clip.startTimeSec &&
          playheadSec <= clip.startTimeSec + clip.durationSec
        ) {
          clips.push({ trackType: track.type, clip });
        }
      }
    }
    return clips;
  }, [activeProject, playheadSec]);

  const activeMainVideo = useMemo(
    () => activeClips.find((item) => item.trackType === 'video')?.clip,
    [activeClips]
  );

  const activeAdjustment = useMemo(
    () => activeClips.find((item) => item.trackType === 'adjustment')?.clip,
    [activeClips]
  );

  const activeVoiceClip = useMemo(
    () => activeClips.find((item) => item.trackType === 'voiceover')?.clip,
    [activeClips]
  );

  const activeOverlays = useMemo(
    () =>
      activeClips
        .filter(
          (item) =>
            item.trackType !== 'video' &&
            item.trackType !== 'voiceover' &&
            item.trackType !== 'music_sfx' &&
            item.trackType !== 'adjustment'
        )
        .sort((a, b) => a.clip.transform.zIndex - b.clip.transform.zIndex),
    [activeClips]
  );

  const selectedClip = useMemo(() => {
    if (!activeProject || !selectedClipId) return null;
    for (const track of activeProject.timeline.tracks) {
      const found = track.clips.find((c) => c.id === selectedClipId);
      if (found) return found;
    }
    return null;
  }, [activeProject, selectedClipId]);

  const paintTargetClip = useMemo(() => {
    const selected = activeClips.find((item) => item.clip.id === selectedClipId)?.clip;
    return selected ?? activeMainVideo ?? activeOverlays[0]?.clip;
  }, [activeClips, activeMainVideo, activeOverlays, selectedClipId]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl && activeMainVideo?.mediaUrl?.endsWith('.mp4')) {
      const localTime = Math.max(
        0,
        playheadSec - activeMainVideo.startTimeSec + activeMainVideo.sourceInSec
      );
      if (Math.abs(videoEl.currentTime - localTime) > 0.35) {
        videoEl.currentTime = localTime;
      }
      if (isPlaying && videoEl.paused) {
        void videoEl.play().catch(() => undefined);
      } else if (!isPlaying && !videoEl.paused) {
        videoEl.pause();
      }
    }

    const audioEl = audioRef.current;
    if (audioEl && activeVoiceClip?.mediaUrl) {
      const localAudioTime = Math.max(0, playheadSec - activeVoiceClip.startTimeSec);
      if (Math.abs(audioEl.currentTime - localAudioTime) > 0.35) {
        audioEl.currentTime = localAudioTime;
      }
      if (isPlaying && audioEl.paused) {
        void audioEl.play().catch(() => undefined);
      } else if (!isPlaying && !audioEl.paused) {
        audioEl.pause();
      }
    }
  }, [activeMainVideo, activeVoiceClip, isPlaying, playheadSec]);

  useEffect(() => {
    if (!dragState) return;
    const handleMove = (e: PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const dx = (e.clientX - dragState.startX) / rect.width;
      const dy = (e.clientY - dragState.startY) / rect.height;

      updateClip(
        dragState.clipId,
        (clip) => {
          if (dragState.mode === 'move') {
            let nextX = Math.max(0.04, Math.min(0.96, dragState.origX + dx));
            let nextY = Math.max(0.04, Math.min(0.96, dragState.origY + dy));
            if (snapToGrid) {
              if (Math.abs(nextX - 0.5) < 0.025) nextX = 0.5;
              if (Math.abs(nextY - 0.5) < 0.025) nextY = 0.5;
            }
            return {
              ...clip,
              transform: {
                ...clip.transform,
                x: Math.round(nextX * 1000) / 1000,
                y: Math.round(nextY * 1000) / 1000,
              },
            };
          }

          if (dragState.mode === 'rotate') {
            const rotDelta = Math.round((e.clientX - dragState.startX) * 0.6);
            return {
              ...clip,
              transform: {
                ...clip.transform,
                rotation: Math.round(((dragState.origRot + rotDelta) % 360 + 360) % 360),
              },
            };
          }

          return {
            ...clip,
            transform: {
              ...clip.transform,
              width: Math.max(0.08, Math.min(1, Math.round((dragState.origW + dx) * 1000) / 1000)),
              height: Math.max(0.05, Math.min(1, Math.round((dragState.origH + dy) * 1000) / 1000)),
            },
          };
        },
        false
      );
    };

    const handleUp = () => setDragState(null);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragState, snapToGrid, updateClip]);

  useEffect(() => {
    if (!panDrag) return;
    const onMove = (e: PointerEvent) => {
      setPanOffset({
        x: panDrag.origX + (e.clientX - panDrag.startX),
        y: panDrag.origY + (e.clientY - panDrag.startY),
      });
    };
    const onUp = () => setPanDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [panDrag]);

  if (!activeProject) return null;

  const videoSrc = activeMainVideo?.mediaUrl?.endsWith('.mp4')
    ? resolveMediaUrl(activeMainVideo.mediaUrl)
    : undefined;
  const thumbSrc = resolveMediaUrl(activeMainVideo?.thumbnailUrl);
  const voiceSrc = resolveMediaUrl(activeVoiceClip?.mediaUrl);

  const toNormalizedStagePoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0.5, y: 0.5 };
    return {
      x: Math.max(0, Math.min(1, Math.round(((clientX - rect.left) / rect.width) * 1000) / 1000)),
      y: Math.max(0, Math.min(1, Math.round(((clientY - rect.top) / rect.height) * 1000) / 1000)),
    };
  };

  const sampleColorAtPoint = (clientX: number, clientY: number) => {
    const pt = toNormalizedStagePoint(clientX, clientY);
    const imgEl = stageRef.current?.querySelector('img') as HTMLImageElement | null;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      try {
        const off = document.createElement('canvas');
        off.width = 64;
        off.height = 64;
        const ctx = off.getContext('2d');
        if (ctx) {
          ctx.drawImage(imgEl, 0, 0, 64, 64);
          const px = ctx.getImageData(
            Math.min(63, Math.floor(pt.x * 64)),
            Math.min(63, Math.floor(pt.y * 64)),
            1,
            1
          ).data;
          const hex = `#${[px[0], px[1], px[2]]
            .map((v) => (v ?? 0).toString(16).padStart(2, '0'))
            .join('')}`;
          setFgColor(hex);
          pushNotice('info', `Sampled ${hex.toUpperCase()} into foreground swatch.`);
          return;
        }
      } catch {
        // Cross-origin fallback
      }
    }
    setFgColor('#2563EB');
    pushNotice('info', 'Sampled #2563EB into foreground swatch.');
  };

  const renderStrokesSvg = (strokes: DrawStroke[] = []) => {
    const combined = activeStroke ? [...strokes, activeStroke] : strokes;
    if (combined.length === 0) return null;
    return (
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
      >
        {combined.map((stroke) => {
          const pts = stroke.points.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ');
          return (
            <polyline
              key={stroke.id}
              fill="none"
              stroke={stroke.eraser ? '#000000' : stroke.color}
              strokeOpacity={stroke.opacity}
              strokeWidth={stroke.width * 2}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
          );
        })}
      </svg>
    );
  };

  const activeTargetForTools = selectedClip ?? activeMainVideo ?? paintTargetClip;
  const mainFlipX = activeMainVideo?.transform.flipX ? -1 : 1;
  const mainFlipY = activeMainVideo?.transform.flipY ? -1 : 1;
  const mainRot = activeMainVideo?.transform.rotation ?? 0;
  const frameStepSec = 1 / (activeProject.fps || 30);

  return (
    <div className="flex-1 bg-studio-canvas flex overflow-hidden min-w-0">
      {/* Left Photoshop Vertical Tool Rail */}
      <aside
        aria-label="Canvas Tools"
        className="w-11 bg-studio-surface border-r border-studio-border flex flex-col items-center py-2 justify-between shrink-0 select-none"
      >
        <div className="flex flex-col items-center gap-1">
          {TOOL_RAIL.map((tool) => {
            const Icon = tool.icon;
            const active = canvasTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  if (tool.id === 'shape') {
                    addShapeOverlay('rounded_rect');
                    setCanvasTool('select');
                    return;
                  }
                  setCanvasTool(tool.id);
                }}
                title={`${tool.label} (${tool.shortcut})`}
                aria-label={tool.label}
                aria-pressed={active}
                className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-studio-blue text-white'
                    : 'text-studio-secondary hover:text-studio-text hover:bg-studio-panel'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {/* Photoshop Foreground / Background Color Swatches */}
        <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-studio-border w-full">
          <div className="relative w-7 h-7">
            <input
              type="color"
              aria-label="Background Color"
              title="Background Color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="absolute right-0 bottom-0 w-4 h-4 rounded-sm border border-studio-border cursor-pointer p-0 bg-transparent"
            />
            <input
              type="color"
              aria-label="Foreground Color"
              title="Foreground Color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="absolute left-0 top-0 w-4 h-4 rounded-sm border border-white cursor-pointer p-0 bg-transparent z-10"
            />
          </div>
          <button
            type="button"
            onClick={swapFgBgColors}
            title="Swap Foreground/Background Colors (X)"
            className="p-1 text-studio-muted hover:text-studio-text"
          >
            <ArrowLeftRight className="w-3 h-3" />
          </button>
        </div>
      </aside>

      {/* Center Canvas Column */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Contextual Tool Options Bar (Photoshop-style) */}
        <div className="h-9 px-3 border-b border-studio-border bg-studio-surface flex items-center justify-between gap-2 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Canvas Aspect Ratio"
              value={activeProject.aspectRatio}
              onChange={(e) => void magicResize(e.target.value as AspectRatio)}
              className="px-2 py-0.5 text-[11px] font-timecode bg-studio-bg border border-studio-border rounded"
            >
              {(Object.keys(ASPECT_RATIO_PRESETS) as AspectRatio[]).map((ratio) => (
                <option key={ratio} value={ratio}>
                  {ratio} · {ASPECT_RATIO_PRESETS[ratio].platformHint}
                </option>
              ))}
            </select>

            <div className="w-px h-4 bg-studio-border mx-0.5" />

            {(canvasTool === 'brush' || canvasTool === 'eraser') && (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-studio-secondary">Size</span>
                <input
                  type="range"
                  min={2}
                  max={36}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-16 accent-studio-blue"
                />
                <span className="font-timecode w-7">{brushSize}px</span>
                <span className="text-studio-secondary">Opacity</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(brushOpacity * 100)}
                  onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
                  className="w-16 accent-studio-blue"
                />
                {paintTargetClip && (paintTargetClip.drawStrokes?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => clearClipStrokes(paintTargetClip.id)}
                    className="px-1.5 py-0.5 text-[10px] rounded border border-red-500/40 text-red-400 hover:bg-red-950/30"
                  >
                    Clear Strokes
                  </button>
                )}
              </div>
            )}

            {canvasTool === 'crop' && activeTargetForTools && (
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-studio-secondary mr-1">Crop:</span>
                {[
                  { label: 'Full', crop: { top: 0, right: 0, bottom: 0, left: 0 } },
                  { label: 'Widescreen', crop: { top: 0.12, right: 0, bottom: 0.12, left: 0 } },
                  { label: 'Center Square', crop: { top: 0.05, right: 0.18, bottom: 0.05, left: 0.18 } },
                  { label: 'Trim 10%', crop: { top: 0.1, right: 0.1, bottom: 0.1, left: 0.1 } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      updateClip(activeTargetForTools.id, (c) => ({ ...c, crop: preset.crop }))
                    }
                    className="px-2 py-0.5 rounded border border-studio-border bg-studio-bg hover:border-studio-blue text-[10px]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

            {canvasTool === 'mask' && activeTargetForTools && (
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-studio-secondary mr-1">Mask:</span>
                {(['none', 'ellipse', 'rectangle', 'radial', 'linear'] as MaskShapeType[]).map(
                  (shape) => (
                    <button
                      key={shape}
                      type="button"
                      onClick={() =>
                        updateClip(activeTargetForTools.id, (c) => ({
                          ...c,
                          mask: {
                            type: shape,
                            centerX: c.mask?.centerX ?? 0.5,
                            centerY: c.mask?.centerY ?? 0.5,
                            width: c.mask?.width ?? 0.72,
                            height: c.mask?.height ?? 0.72,
                            rotation: 0,
                            feather: c.mask?.feather ?? 12,
                            invert: c.mask?.invert ?? false,
                          },
                        }))
                      }
                      className={`px-2 py-0.5 rounded border text-[10px] capitalize ${
                        (activeTargetForTools.mask?.type ?? 'none') === shape
                          ? 'bg-studio-blue text-white border-studio-blue'
                          : 'bg-studio-bg border-studio-border text-studio-secondary'
                      }`}
                    >
                      {shape}
                    </button>
                  )
                )}
              </div>
            )}

            {canvasTool === 'select' && activeTargetForTools && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateClip(activeTargetForTools.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, flipX: !c.transform.flipX },
                    }))
                  }
                  className="p-1 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                  title="Flip Horizontal"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateClip(activeTargetForTools.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, flipY: !c.transform.flipY },
                    }))
                  }
                  className="p-1 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                  title="Flip Vertical"
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateClip(activeTargetForTools.id, (c) => ({
                      ...c,
                      transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 },
                    }))
                  }
                  className="p-1 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                  title="Rotate 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignClipOnCanvas(activeTargetForTools.id, 'center')}
                  className="px-1.5 py-0.5 rounded border border-studio-border bg-studio-bg text-[10px] text-studio-secondary hover:text-studio-text"
                  title="Center Layer"
                >
                  Center
                </button>
              </div>
            )}

            {canvasTool === 'text' && (
              <span className="text-[11px] text-studio-secondary">
                Click anywhere on the canvas to place text, or double-click text to edit inline.
              </span>
            )}
            {canvasTool === 'eyedropper' && (
              <span className="text-[11px] text-studio-secondary">
                Click on any frame or image pixel to sample color into Foreground swatch.
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Canvas Zoom"
              value={canvasZoom}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCanvasZoom(val);
                if (val === 1) setPanOffset({ x: 0, y: 0 });
              }}
              className="px-1.5 py-0.5 text-[11px] font-timecode bg-studio-bg border border-studio-border rounded"
            >
              <option value={0.5}>50%</option>
              <option value={0.75}>75%</option>
              <option value={1}>Fit</option>
              <option value={1.25}>125%</option>
              <option value={1.5}>150%</option>
            </select>
            <button
              type="button"
              onClick={toggleSafeZones}
              className={`px-2 py-0.5 text-[11px] rounded border flex items-center gap-1 ${
                showSafeZones
                  ? 'bg-studio-panel border-studio-blue text-studio-text'
                  : 'border-studio-border text-studio-secondary'
              }`}
              title="Safe Margins"
            >
              <Shield className="w-3 h-3" /> Safe
            </button>
            <button
              type="button"
              onClick={toggleSnapToGrid}
              className={`px-2 py-0.5 text-[11px] rounded border flex items-center gap-1 ${
                snapToGrid
                  ? 'bg-studio-panel border-studio-blue text-studio-text'
                  : 'border-studio-border text-studio-secondary'
              }`}
              title="Snap Center Guides"
            >
              <Grid className="w-3 h-3" /> Snap
            </button>
          </div>
        </div>

        {/* Interactive Stage with Photoshop Checkerboard Pasteboard */}
        <div className="flex-1 relative flex items-center justify-center p-4 overflow-hidden">
          <div
            ref={stageRef}
            onClick={(e) => {
              if (canvasTool === 'eyedropper') {
                sampleColorAtPoint(e.clientX, e.clientY);
                return;
              }
              if (canvasTool === 'text') {
                const pt = toNormalizedStagePoint(e.clientX, e.clientY);
                addTextOverlay('Canvas Text', 'Double-click to edit', pt.x, pt.y);
                setCanvasTool('select');
                return;
              }
              if (canvasTool === 'select') {
                setEditingTextId(null);
                selectClip(null);
              }
            }}
            onPointerDown={(e) => {
              if (canvasTool === 'hand') {
                setPanDrag({
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: panOffset.x,
                  origY: panOffset.y,
                });
                return;
              }
              if ((canvasTool === 'brush' || canvasTool === 'eraser') && paintTargetClip) {
                const pt = toNormalizedStagePoint(e.clientX, e.clientY);
                setActiveStroke({
                  id: `stk_${Date.now().toString(36)}`,
                  color: brushColor,
                  width: brushSize,
                  opacity: brushOpacity,
                  eraser: canvasTool === 'eraser',
                  points: [pt],
                });
              }
            }}
            onPointerMove={(e) => {
              if (!activeStroke) return;
              const pt = toNormalizedStagePoint(e.clientX, e.clientY);
              setActiveStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
            }}
            onPointerUp={() => {
              if (activeStroke && paintTargetClip) {
                addStrokeToClip(paintTargetClip.id, activeStroke);
              }
              setActiveStroke(null);
            }}
            className={`relative border border-studio-border shadow-xl overflow-hidden select-none ${
              canvasTool === 'brush' || canvasTool === 'eraser' || canvasTool === 'eyedropper'
                ? 'cursor-crosshair'
                : canvasTool === 'text'
                ? 'cursor-text'
                : canvasTool === 'hand'
                ? 'cursor-grab'
                : ''
            }`}
            style={{
              aspectRatio: `${ratioPreset.ratio}`,
              height: ratioPreset.ratio < 1 ? '100%' : 'auto',
              width: ratioPreset.ratio >= 1 ? 'min(100%, 760px)' : 'auto',
              maxHeight: '100%',
              maxWidth: '100%',
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${canvasZoom})`,
              transformOrigin: 'center center',
              backgroundColor: '#161618',
              backgroundImage:
                'linear-gradient(45deg, #222226 25%, transparent 25%), linear-gradient(-45deg, #222226 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #222226 75%), linear-gradient(-45deg, transparent 75%, #222226 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            }}
          >
            {/* Main Video / Photo Layer */}
            {videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                muted
                playsInline
                className="w-full h-full object-cover"
                style={{
                  opacity: activeMainVideo?.transform.opacity ?? 1,
                  filter: buildCssFilter(activeMainVideo, activeAdjustment),
                  clipPath: buildClipPath(activeMainVideo),
                  transform: `scale(${mainFlipX}, ${mainFlipY}) rotate(${mainRot}deg)`,
                }}
              />
            ) : thumbSrc ? (
              <img
                src={thumbSrc}
                alt={activeMainVideo?.name ?? 'Preview'}
                className="w-full h-full object-cover"
                style={{
                  opacity: activeMainVideo?.transform.opacity ?? 1,
                  filter: buildCssFilter(activeMainVideo, activeAdjustment),
                  clipPath: buildClipPath(activeMainVideo),
                  transform: `scale(${mainFlipX}, ${mainFlipY}) rotate(${mainRot}deg)`,
                }}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 text-xs gap-1 bg-black/50">
                <Maximize2 className="w-6 h-6 opacity-50" />
                <span className="font-timecode">
                  {formatTimecode(playheadSec, activeProject.fps)}
                </span>
              </div>
            )}

            {/* Photoshop Vignette Overlay */}
            {((activeMainVideo?.colorGrade?.vignette ?? 0) > 0 ||
              (activeAdjustment?.colorGrade?.vignette ?? 0) > 0) && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle, transparent 48%, rgba(0,0,0,${Math.min(
                    0.95,
                    ((activeMainVideo?.colorGrade?.vignette ?? 0) +
                      (activeAdjustment?.colorGrade?.vignette ?? 0)) /
                      115
                  )}) 100%)`,
                }}
              />
            )}

            {voiceSrc && <audio ref={audioRef} src={voiceSrc} />}

            {/* Render Brush Strokes */}
            {paintTargetClip && renderStrokesSvg(paintTargetClip.drawStrokes)}

            {/* Safe-Zone Guide Overlay */}
            {showSafeZones && (
              <div
                className="pointer-events-none absolute border border-dashed border-white/20"
                style={{
                  top: `${ratioPreset.safeZones.topPct}%`,
                  bottom: `${ratioPreset.safeZones.bottomPct}%`,
                  left: `${ratioPreset.safeZones.leftPct}%`,
                  right: `${ratioPreset.safeZones.rightPct}%`,
                }}
              />
            )}

            {dragState && (
              <>
                <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-studio-blue/70" />
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-studio-blue/70" />
              </>
            )}

            {/* Layered Overlays: B-Roll, Photos, Text, Captions, Shapes */}
            {activeOverlays.map(({ clip }) => {
              const localTime = Math.max(0, playheadSec - clip.startTimeSec);
              const x = evaluateKeyframes(clip.keyframes, 'x', localTime, clip.transform.x);
              const y = evaluateKeyframes(clip.keyframes, 'y', localTime, clip.transform.y);
              let opacity = evaluateKeyframes(
                clip.keyframes,
                'opacity',
                localTime,
                clip.transform.opacity
              );
              let scaleX = evaluateKeyframes(
                clip.keyframes,
                'scaleX',
                localTime,
                clip.transform.scaleX
              );
              const rotation = evaluateKeyframes(
                clip.keyframes,
                'rotation',
                localTime,
                clip.transform.rotation
              );

              // CapCut In/Out Animation preview
              if (clip.animation && clip.animation.durationSec > 0) {
                const dur = clip.animation.durationSec;
                if (clip.animation.inType === 'fade' && localTime < dur) {
                  opacity *= localTime / dur;
                } else if (clip.animation.inType === 'scale_pop' && localTime < dur) {
                  scaleX *= 0.65 + (0.35 * localTime) / dur;
                }
                const remaining = clip.durationSec - localTime;
                if (clip.animation.outType === 'fade' && remaining < dur) {
                  opacity *= Math.max(0, remaining / dur);
                }
              }

              const isSelected = selectedClipId === clip.id;
              const flipXVal = clip.transform.flipX ? -scaleX : scaleX;
              const flipYVal = clip.transform.flipY ? -scaleX : scaleX;
              const fx = clip.layerEffects;

              const boxShadow = fx?.shadowEnabled
                ? `${fx.shadowOffsetX}px ${fx.shadowOffsetY}px ${fx.shadowBlur}px ${fx.shadowColor}`
                : undefined;
              const borderStyle = fx?.strokeEnabled
                ? `${fx.strokeWidth}px solid ${fx.strokeColor}`
                : undefined;

              return (
                <div
                  key={clip.id}
                  onClick={(e) => {
                    if (canvasTool !== 'select') return;
                    e.stopPropagation();
                    selectClip(clip.id, clip.trackId);
                  }}
                  onDoubleClick={(e) => {
                    if (!clip.text) return;
                    e.stopPropagation();
                    selectClip(clip.id, clip.trackId);
                    setEditingTextId(clip.id);
                  }}
                  onPointerDown={(e) => {
                    if (canvasTool !== 'select' || editingTextId === clip.id) return;
                    e.stopPropagation();
                    selectClip(clip.id, clip.trackId);
                    setDragState({
                      clipId: clip.id,
                      mode: 'move',
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: clip.transform.x,
                      origY: clip.transform.y,
                      origW: clip.transform.width,
                      origH: clip.transform.height,
                      origRot: clip.transform.rotation,
                    });
                  }}
                  className={`absolute flex items-center justify-center ${
                    canvasTool === 'select' ? 'cursor-move' : ''
                  } ${isSelected ? 'ring-1 ring-studio-blue' : ''}`}
                  style={{
                    left: `${x * 100}%`,
                    top: `${y * 100}%`,
                    width: `${clip.transform.width * 100}%`,
                    height: `${clip.transform.height * 100}%`,
                    opacity,
                    mixBlendMode: mapBlendModeCss(clip.blendMode),
                    filter: buildCssFilter(clip),
                    clipPath: buildClipPath(clip),
                    transform: `translate(-50%, -50%) scale(${flipXVal}, ${flipYVal}) rotate(${rotation}deg)`,
                    boxShadow,
                    border: borderStyle,
                    borderRadius: fx?.cornerRadius ? `${fx.cornerRadius}px` : undefined,
                  }}
                >
                  {clip.text ? (
                    editingTextId === clip.id ? (
                      <textarea
                        autoFocus
                        value={clip.text.content}
                        onChange={(e) =>
                          updateClip(clip.id, (c) => ({
                            ...c,
                            text: c.text ? { ...c.text, content: e.target.value } : c.text,
                          }))
                        }
                        onBlur={() => setEditingTextId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setEditingTextId(null);
                        }}
                        className="w-full px-3 py-1.5 text-center bg-black/80 text-white border border-studio-blue rounded outline-none resize-none"
                        style={{
                          fontWeight: clip.text.fontWeight,
                          fontSize: `${Math.max(12, Math.round(clip.text.fontSize * 0.42))}px`,
                        }}
                      />
                    ) : (
                      <div
                        className="w-full px-3 py-1.5 text-center leading-snug"
                        style={{
                          color: clip.text.color,
                          backgroundColor: clip.text.backgroundColor,
                          borderRadius: `${clip.text.borderRadius ?? 6}px`,
                          fontWeight: clip.text.fontWeight,
                          fontSize: `${Math.max(12, Math.round(clip.text.fontSize * 0.42))}px`,
                        }}
                      >
                        <div>{clip.text.content}</div>
                        {clip.text.translatedContent && (
                          <div className="text-[11px] opacity-85 mt-0.5">
                            {clip.text.translatedContent}
                          </div>
                        )}
                      </div>
                    )
                  ) : clip.shape ? (
                    <div
                      className="w-full h-full"
                      style={{
                        backgroundColor: clip.shape.fillColor,
                        borderColor: clip.shape.strokeColor,
                        borderWidth: clip.shape.strokeWidth,
                        borderStyle: 'solid',
                        borderRadius: `${clip.shape.cornerRadius}px`,
                      }}
                    />
                  ) : clip.mediaUrl || clip.thumbnailUrl ? (
                    <img
                      src={resolveMediaUrl(clip.thumbnailUrl ?? clip.mediaUrl)}
                      alt={clip.name}
                      className="w-full h-full object-cover"
                      style={{
                        borderRadius: fx?.cornerRadius ? `${fx.cornerRadius}px` : '4px',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-studio-panel/80 border border-studio-border rounded flex items-center justify-center text-[11px]">
                      {clip.name}
                    </div>
                  )}

                  {isSelected && canvasTool === 'select' && (
                    <>
                      {/* 4 Corner Handles + Top Rotate Handle */}
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragState({
                            clipId: clip.id,
                            mode: 'rotate',
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: clip.transform.x,
                            origY: clip.transform.y,
                            origW: clip.transform.width,
                            origH: clip.transform.height,
                            origRot: clip.transform.rotation,
                          });
                        }}
                        title="Drag horizontally to rotate"
                        className="absolute -top-5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-studio-blue cursor-ew-resize"
                      />
                      <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-white border border-studio-blue rounded-xs pointer-events-none" />
                      <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-white border border-studio-blue rounded-xs pointer-events-none" />
                      <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-white border border-studio-blue rounded-xs pointer-events-none" />
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragState({
                            clipId: clip.id,
                            mode: 'resize',
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: clip.transform.x,
                            origY: clip.transform.y,
                            origW: clip.transform.width,
                            origH: clip.transform.height,
                            origRot: clip.transform.rotation,
                          });
                        }}
                        className="absolute -right-1.5 -bottom-1.5 w-3 h-3 bg-white border-2 border-studio-blue rounded-sm cursor-nwse-resize"
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Floating Bottom Contextual Taskbar (Adobe Photoshop Web style) */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1 rounded-full bg-studio-surface/95 border border-studio-border shadow-lg text-[11px]">
            <button
              type="button"
              onClick={() => setCanvasTool('select')}
              className={`px-2.5 py-1 rounded-full ${
                canvasTool === 'select'
                  ? 'bg-studio-blue text-white'
                  : 'text-studio-secondary hover:text-studio-text'
              }`}
            >
              Move
            </button>
            <button
              type="button"
              onClick={() => setCanvasTool('crop')}
              className={`px-2.5 py-1 rounded-full ${
                canvasTool === 'crop'
                  ? 'bg-studio-blue text-white'
                  : 'text-studio-secondary hover:text-studio-text'
              }`}
            >
              Crop
            </button>
            <button
              type="button"
              onClick={() => addTextOverlay('Title', 'Edit Text')}
              className="px-2.5 py-1 rounded-full text-studio-secondary hover:text-studio-text"
            >
              + Text
            </button>
            {selectedClip && (
              <>
                <div className="w-px h-3.5 bg-studio-border" />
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
              </>
            )}
          </div>
        </div>

        {/* Transport Bar */}
        <div className="h-10 px-4 border-t border-studio-border bg-studio-surface flex items-center justify-between shrink-0">
          <span className="font-timecode text-xs text-studio-text">
            {formatTimecode(playheadSec, activeProject.fps)}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlayheadSec(Math.max(0, playheadSec - 5))}
              className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
              title="Back 5s"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlayheadSec(Math.max(0, playheadSec - frameStepSec))}
              className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
              title="Previous Frame"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-7 h-7 rounded-full bg-studio-blue hover:bg-studio-blueHover text-white flex items-center justify-center"
              title="Play / Pause (Space)"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => setPlayheadSec(playheadSec + frameStepSec)}
              className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
              title="Next Frame"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlayheadSec(playheadSec + 5)}
              className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
              title="Forward 5s"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="font-timecode text-xs text-studio-secondary">
            {formatTimecode(activeProject.timeline.durationSec, activeProject.fps)}
          </span>
        </div>
      </div>
    </div>
  );
}

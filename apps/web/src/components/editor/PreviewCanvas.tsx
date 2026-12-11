import {
  ASPECT_RATIO_PRESETS,
  type AspectRatio,
  type BlendMode,
  type DrawStroke,
  type TimelineClip,
  evaluateKeyframes,
  formatTimecode,
} from '@frameline/shared';
import {
  Brush,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Maximize2,
  MousePointer,
  Pause,
  Play,
  RotateCw,
  Shield,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveMediaUrl } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

function buildCssFilter(clip?: TimelineClip): string | undefined {
  const grade = clip?.colorGrade;
  if (!grade) return undefined;
  const brightness = 100 + grade.exposure * 0.5;
  const contrast = 100 + grade.contrast * 0.6;
  const saturate = Math.max(0, 100 + grade.saturation);
  const sepia = grade.temperature > 0 ? grade.temperature * 0.35 : 0;
  const hue = grade.hueShift ?? 0;
  const blur = grade.blurPx ?? 0;
  return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%) hue-rotate(${hue}deg) blur(${blur}px)`;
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

function buildClipPathFromMask(clip?: TimelineClip): string | undefined {
  const mask = clip?.mask;
  if (!mask || mask.type === 'none') return undefined;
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
      return undefined;
  }
}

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
    setPlayheadSec,
    setIsPlaying,
    selectClip,
    updateClip,
    toggleSafeZones,
    toggleSnapToGrid,
    magicResize,
    setCanvasTool,
    setBrushColor,
    setBrushSize,
    addStrokeToClip,
    clearClipStrokes,
  } = useStudioStore();

  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [dragState, setDragState] = useState<{
    clipId: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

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
            item.trackType !== 'music_sfx'
        )
        .sort((a, b) => a.clip.transform.zIndex - b.clip.transform.zIndex),
    [activeClips]
  );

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
            let nextX = Math.max(0.05, Math.min(0.95, dragState.origX + dx));
            let nextY = Math.max(0.05, Math.min(0.95, dragState.origY + dy));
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

          return {
            ...clip,
            transform: {
              ...clip.transform,
              width: Math.max(0.1, Math.min(1, Math.round((dragState.origW + dx) * 1000) / 1000)),
              height: Math.max(0.06, Math.min(1, Math.round((dragState.origH + dy) * 1000) / 1000)),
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

  const mainFlipX = activeMainVideo?.transform.flipX ? -1 : 1;
  const mainFlipY = activeMainVideo?.transform.flipY ? -1 : 1;
  const mainRot = activeMainVideo?.transform.rotation ?? 0;

  return (
    <div className="flex-1 bg-studio-canvas flex flex-col overflow-hidden">
      {/* Canvas Top Photoshop + Framing Toolbar */}
      <div className="px-3 py-1.5 border-b border-studio-border bg-studio-surface flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Resize Canvas"
            value={activeProject.aspectRatio}
            onChange={(e) => void magicResize(e.target.value as AspectRatio)}
            className="px-2 py-1 text-xs font-timecode bg-studio-bg border border-studio-border rounded"
          >
            {(Object.keys(ASPECT_RATIO_PRESETS) as AspectRatio[]).map((ratio) => (
              <option key={ratio} value={ratio}>
                {ratio} · {ASPECT_RATIO_PRESETS[ratio].platformHint}
              </option>
            ))}
          </select>

          <div className="w-px h-4 bg-studio-border mx-1" />

          {/* Photoshop Select / Brush / Eraser Tools */}
          <button
            type="button"
            onClick={() => setCanvasTool('select')}
            className={`p-1.5 rounded border ${
              canvasTool === 'select'
                ? 'bg-studio-blue text-white border-studio-blue'
                : 'bg-studio-bg border-studio-border text-studio-secondary'
            }`}
            title="Move / Select Tool"
          >
            <MousePointer className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCanvasTool('brush')}
            className={`p-1.5 rounded border ${
              canvasTool === 'brush'
                ? 'bg-studio-blue text-white border-studio-blue'
                : 'bg-studio-bg border-studio-border text-studio-secondary'
            }`}
            title="Paint Brush Tool"
          >
            <Brush className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCanvasTool('eraser')}
            className={`p-1.5 rounded border ${
              canvasTool === 'eraser'
                ? 'bg-studio-blue text-white border-studio-blue'
                : 'bg-studio-bg border-studio-border text-studio-secondary'
            }`}
            title="Mask / Paint Eraser"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>

          {(canvasTool === 'brush' || canvasTool === 'eraser') && (
            <div className="flex items-center gap-1.5 pl-1">
              {canvasTool === 'brush' && (
                <input
                  type="color"
                  value={brushColor}
                  onChange={(e) => setBrushColor(e.target.value)}
                  className="w-6 h-6 bg-studio-bg border border-studio-border rounded cursor-pointer"
                  title="Brush Color"
                />
              )}
              <input
                type="range"
                min={2}
                max={24}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-16 accent-studio-blue"
                title="Brush Size"
              />
              {paintTargetClip && (paintTargetClip.drawStrokes?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => clearClipStrokes(paintTargetClip.id)}
                  className="p-1 text-red-400 hover:text-red-300"
                  title="Clear Brush Strokes"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {paintTargetClip && (
            <>
              <div className="w-px h-4 bg-studio-border mx-1" />
              <button
                type="button"
                onClick={() =>
                  updateClip(paintTargetClip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, flipX: !c.transform.flipX },
                  }))
                }
                className="p-1.5 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                title="Flip Horizontal"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateClip(paintTargetClip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, flipY: !c.transform.flipY },
                  }))
                }
                className="p-1.5 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                title="Flip Vertical"
              >
                <FlipVertical className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateClip(paintTargetClip.id, (c) => ({
                    ...c,
                    transform: { ...c.transform, rotation: (c.transform.rotation + 90) % 360 },
                  }))
                }
                className="p-1.5 rounded border border-studio-border bg-studio-bg text-studio-secondary hover:text-studio-text"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Canvas Zoom"
            value={canvasZoom}
            onChange={(e) => setCanvasZoom(Number(e.target.value))}
            className="px-1.5 py-1 text-[11px] font-timecode bg-studio-bg border border-studio-border rounded"
          >
            <option value={0.75}>75%</option>
            <option value={1}>Fit</option>
            <option value={1.25}>125%</option>
          </select>
          <button
            type="button"
            onClick={toggleSafeZones}
            className={`px-2 py-1 text-[11px] rounded border flex items-center gap-1 ${
              showSafeZones
                ? 'bg-studio-panel border-studio-blue text-studio-text'
                : 'border-studio-border text-studio-secondary'
            }`}
          >
            <Shield className="w-3 h-3" /> Safe Zone
          </button>
          <button
            type="button"
            onClick={toggleSnapToGrid}
            className={`px-2 py-1 text-[11px] rounded border flex items-center gap-1 ${
              snapToGrid
                ? 'bg-studio-panel border-studio-blue text-studio-text'
                : 'border-studio-border text-studio-secondary'
            }`}
          >
            <Grid className="w-3 h-3" /> Snap
          </button>
        </div>
      </div>

      {/* Interactive Stage */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        <div
          ref={stageRef}
          onClick={() => {
            if (canvasTool === 'select') selectClip(null);
          }}
          onPointerDown={(e) => {
            if ((canvasTool === 'brush' || canvasTool === 'eraser') && paintTargetClip) {
              const pt = toNormalizedStagePoint(e.clientX, e.clientY);
              setActiveStroke({
                id: `stk_${Date.now().toString(36)}`,
                color: brushColor,
                width: brushSize,
                opacity: 0.9,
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
          className={`relative bg-black border border-studio-border shadow-lg overflow-hidden select-none ${
            canvasTool === 'brush' || canvasTool === 'eraser' ? 'cursor-crosshair' : ''
          }`}
          style={{
            aspectRatio: `${ratioPreset.ratio}`,
            height: ratioPreset.ratio < 1 ? '100%' : 'auto',
            width: ratioPreset.ratio >= 1 ? 'min(100%, 720px)' : 'auto',
            maxHeight: '100%',
            maxWidth: '100%',
            transform: `scale(${canvasZoom})`,
            transformOrigin: 'center center',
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
                filter: buildCssFilter(activeMainVideo),
                clipPath: buildClipPathFromMask(activeMainVideo),
                transform: `scale(${mainFlipX}, ${mainFlipY}) rotate(${mainRot}deg)`,
              }}
            />
          ) : thumbSrc ? (
            <img
              src={thumbSrc}
              alt={activeMainVideo?.name ?? 'Preview'}
              className="w-full h-full object-cover"
              style={{
                filter: buildCssFilter(activeMainVideo),
                clipPath: buildClipPathFromMask(activeMainVideo),
                transform: `scale(${mainFlipX}, ${mainFlipY}) rotate(${mainRot}deg)`,
              }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 text-xs gap-1">
              <Maximize2 className="w-6 h-6 opacity-50" />
              <span>Canvas at {formatTimecode(playheadSec, activeProject.fps)}</span>
            </div>
          )}

          {/* Photoshop Vignette Overlay */}
          {(activeMainVideo?.colorGrade?.vignette ?? 0) > 0 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle, transparent 48%, rgba(0,0,0,${
                  (activeMainVideo!.colorGrade!.vignette ?? 0) / 115
                }) 100%)`,
              }}
            />
          )}

          {voiceSrc && <audio ref={audioRef} src={voiceSrc} />}

          {/* Render Brush Strokes on active target */}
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
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-studio-blue/60" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-studio-blue/60" />
            </>
          )}

          {/* Photoshop / Canva Overlays: Photos, Text, Captions, Shapes */}
          {activeOverlays.map(({ clip }) => {
            const localTime = Math.max(0, playheadSec - clip.startTimeSec);
            const x = evaluateKeyframes(clip.keyframes, 'x', localTime, clip.transform.x);
            const y = evaluateKeyframes(clip.keyframes, 'y', localTime, clip.transform.y);
            const opacity = evaluateKeyframes(
              clip.keyframes,
              'opacity',
              localTime,
              clip.transform.opacity
            );
            const scaleX = evaluateKeyframes(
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
                onPointerDown={(e) => {
                  if (canvasTool !== 'select') return;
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
                  });
                }}
                className={`absolute cursor-move flex items-center justify-center ${
                  isSelected ? 'ring-2 ring-studio-blue' : ''
                }`}
                style={{
                  left: `${x * 100}%`,
                  top: `${y * 100}%`,
                  width: `${clip.transform.width * 100}%`,
                  height: `${clip.transform.height * 100}%`,
                  opacity,
                  mixBlendMode: mapBlendModeCss(clip.blendMode),
                  filter: buildCssFilter(clip),
                  clipPath: buildClipPathFromMask(clip),
                  transform: `translate(-50%, -50%) scale(${flipXVal}, ${flipYVal}) rotate(${rotation}deg)`,
                  boxShadow,
                  border: borderStyle,
                  borderRadius: fx?.cornerRadius ? `${fx.cornerRadius}px` : undefined,
                }}
              >
                {clip.text ? (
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
                      });
                    }}
                    className="absolute -right-1.5 -bottom-1.5 w-3 h-3 bg-white border-2 border-studio-blue rounded-sm cursor-nwse-resize"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Transport Bar */}
      <div className="px-4 py-2 border-t border-studio-border bg-studio-surface flex items-center justify-between">
        <span className="font-timecode text-xs text-studio-text">
          {formatTimecode(playheadSec, activeProject.fps)}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlayheadSec(Math.max(0, playheadSec - 5))}
            className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
            title="Back 5s"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-8 h-8 rounded-full bg-studio-blue hover:bg-studio-blueHover text-white flex items-center justify-center"
            title="Play / Pause (Space)"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => setPlayheadSec(playheadSec + 5)}
            className="p-1.5 rounded hover:bg-studio-panel text-studio-secondary"
            title="Forward 5s"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <span className="font-timecode text-xs text-studio-secondary">
          {formatTimecode(activeProject.timeline.durationSec, activeProject.fps)}
        </span>
      </div>
    </div>
  );
}

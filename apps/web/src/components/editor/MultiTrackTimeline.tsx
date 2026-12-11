import {
  STUDIO_DARK_THEME,
  STUDIO_LIGHT_THEME,
  type TimelineClip,
  formatTimecode,
  pixelsToSeconds,
  secondsToPixels,
  snapToNearestTarget,
} from '@frameline/shared';
import {
  Copy,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Magnet,
  Music2,
  Redo2,
  RotateCcw,
  Scissors,
  Snowflake,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudioStore } from '../../store/useStudioStore';

const TRACK_HEADER_WIDTH = 168;

export function MultiTrackTimeline() {
  const {
    theme,
    activeProject,
    playheadSec,
    selectedClipId,
    undoStack,
    redoStack,
    setPlayheadSec,
    selectClip,
    undo,
    redo,
    setTimelineZoom,
    toggleRippleEdit,
    toggleMagneticSnap,
    splitClipAtPlayhead,
    rippleDeleteClip,
    duplicateClip,
    freezeFrameClip,
    toggleReverseClip,
    extractAudioFromClip,
    updateClip,
    addBeatMarkerAtPlayhead,
    toggleTrackFlag,
    toggleTrackAutoDucking,
  } = useStudioStore();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [clipDrag, setClipDrag] = useState<{
    clipId: string;
    mode: 'move' | 'trim_left' | 'trim_right';
    startX: number;
    origStart: number;
    origDuration: number;
    origSourceIn: number;
  } | null>(null);

  const palette = theme === 'light' ? STUDIO_LIGHT_THEME : STUDIO_DARK_THEME;

  // Collect magnetic snap points across all clip edges, markers, and playhead
  const snapTargets = useMemo(() => {
    if (!activeProject) return [0];
    const points = new Set<number>([0, playheadSec]);
    for (const m of activeProject.timeline.markers) {
      points.add(m.timeSec);
    }
    for (const t of activeProject.timeline.tracks) {
      for (const c of t.clips) {
        points.add(c.startTimeSec);
        points.add(c.startTimeSec + c.durationSec);
      }
    }
    return Array.from(points);
  }, [activeProject, playheadSec]);

  // Drag / Trim pointer handlers
  useEffect(() => {
    if (!clipDrag || !activeProject) return;
    const zoom = activeProject.timeline.zoomPixelsPerSec;
    const snapEnabled = activeProject.timeline.magneticSnapping;

    const onMove = (e: PointerEvent) => {
      const deltaSec = (e.clientX - clipDrag.startX) / Math.max(1, zoom);
      updateClip(
        clipDrag.clipId,
        (clip: TimelineClip) => {
          if (clipDrag.mode === 'move') {
            let nextStart = Math.max(0, clipDrag.origStart + deltaSec);
            if (snapEnabled) {
              const snap = snapToNearestTarget(
                nextStart,
                snapTargets.filter((t) => Math.abs(t - clipDrag.origStart) > 0.05),
                0.2
              );
              if (snap.didSnap) nextStart = snap.snappedSec;
            }
            return { ...clip, startTimeSec: Math.round(nextStart * 100) / 100 };
          }

          if (clipDrag.mode === 'trim_right') {
            const nextDur = Math.max(0.4, clipDrag.origDuration + deltaSec);
            return {
              ...clip,
              durationSec: Math.round(nextDur * 100) / 100,
              sourceOutSec: Math.round((clip.sourceInSec + nextDur * clip.speed) * 100) / 100,
            };
          }

          // trim_left
          const clampedDelta = Math.min(clipDrag.origDuration - 0.4, Math.max(-clipDrag.origStart, deltaSec));
          const nextStart = Math.max(0, clipDrag.origStart + clampedDelta);
          const nextDur = Math.max(0.4, clipDrag.origDuration - clampedDelta);
          return {
            ...clip,
            startTimeSec: Math.round(nextStart * 100) / 100,
            durationSec: Math.round(nextDur * 100) / 100,
            sourceInSec: Math.max(0, Math.round((clipDrag.origSourceIn + clampedDelta * clip.speed) * 100) / 100),
          };
        },
        false
      );
    };

    const onUp = () => setClipDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [activeProject, clipDrag, snapTargets, updateClip]);

  if (!activeProject) return null;

  const { timeline, fps } = activeProject;
  const zoom = timeline.zoomPixelsPerSec;
  const totalSec = Math.max(30, timeline.durationSec + 10);
  const timelineWidthPx = Math.max(800, secondsToPixels(totalSec, zoom));
  const tickIntervalSec = zoom >= 60 ? 1 : zoom >= 25 ? 5 : 15;
  const ticks: number[] = [];
  for (let s = 0; s <= totalSec; s += tickIntervalSec) {
    ticks.push(s);
  }

  const handleRulerSeek = (clientX: number) => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    const xInsideTracks = clientX - rect.left + scroller.scrollLeft - TRACK_HEADER_WIDTH;
    const targetSec = pixelsToSeconds(Math.max(0, xInsideTracks), zoom);
    setPlayheadSec(targetSec);
  };

  return (
    <section className="h-72 border-t border-studio-border bg-studio-surface flex flex-col select-none shrink-0">
      {/* Timeline Action Toolbar */}
      <div className="px-3 py-1.5 border-b border-studio-border bg-studio-bg flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={undo}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={redo}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-studio-border mx-1" />

          <button
            type="button"
            onClick={() => splitClipAtPlayhead()}
            className="px-2 py-1 text-[11px] font-medium bg-studio-panel hover:border-studio-blue border border-studio-border rounded flex items-center gap-1"
            title="Split clip at playhead (S)"
          >
            <Scissors className="w-3 h-3" /> Split
          </button>
          <button
            type="button"
            disabled={!selectedClipId}
            onClick={() => selectedClipId && duplicateClip(selectedClipId)}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Duplicate selected clip"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedClipId}
            onClick={() => selectedClipId && freezeFrameClip(selectedClipId)}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Freeze Frame (3s)"
          >
            <Snowflake className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedClipId}
            onClick={() => selectedClipId && toggleReverseClip(selectedClipId)}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Reverse Clip"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedClipId}
            onClick={() => selectedClipId && extractAudioFromClip(selectedClipId)}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-studio-secondary"
            title="Extract Audio to Track"
          >
            <Music2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedClipId}
            onClick={() => selectedClipId && rippleDeleteClip(selectedClipId)}
            className="p-1.5 rounded hover:bg-studio-panel disabled:opacity-35 text-red-400"
            title="Ripple Delete (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-studio-border mx-1" />

          <button
            type="button"
            onClick={addBeatMarkerAtPlayhead}
            className="px-2 py-1 text-[11px] rounded border border-studio-border hover:border-studio-blue flex items-center gap-1 text-studio-secondary"
            title="Drop Beat Marker at Playhead"
          >
            <Flag className="w-3 h-3 text-amber-500" /> Beat
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMagneticSnap}
            className={`px-2 py-1 text-[11px] rounded border flex items-center gap-1 ${
              timeline.magneticSnapping
                ? 'bg-studio-panel border-studio-blue text-studio-text'
                : 'border-studio-border text-studio-secondary'
            }`}
          >
            <Magnet className="w-3 h-3" /> Snap
          </button>
          <button
            type="button"
            onClick={toggleRippleEdit}
            className={`px-2 py-1 text-[11px] rounded border ${
              timeline.rippleEditEnabled
                ? 'bg-studio-panel border-studio-blue text-studio-text'
                : 'border-studio-border text-studio-secondary'
            }`}
          >
            Ripple
          </button>

          <div className="flex items-center gap-1 pl-2 border-l border-studio-border">
            <button
              type="button"
              onClick={() => setTimelineZoom(zoom - 10)}
              className="p-1 text-studio-secondary hover:text-studio-text"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={8}
              max={160}
              value={zoom}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
              className="w-20 accent-studio-blue"
            />
            <button
              type="button"
              onClick={() => setTimelineZoom(zoom + 10)}
              className="p-1 text-studio-secondary hover:text-studio-text"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Multi-Track Grid */}
      <div ref={scrollContainerRef} className="flex-1 overflow-auto relative bg-studio-track">
        <div style={{ width: TRACK_HEADER_WIDTH + timelineWidthPx }} className="relative min-h-full">
          {/* Ruler Row */}
          <div className="sticky top-0 z-20 flex h-7 bg-studio-ruler border-b border-studio-border">
            <div
              style={{ width: TRACK_HEADER_WIDTH }}
              className="sticky left-0 z-30 bg-studio-ruler border-r border-studio-border px-3 flex items-center text-[10px] font-timecode text-studio-secondary shrink-0"
            >
              {formatTimecode(playheadSec, fps)}
            </div>
            <div
              className="relative flex-1 cursor-pointer"
              onPointerDown={(e) => handleRulerSeek(e.clientX)}
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: secondsToPixels(sec, zoom) }}
                  className="absolute top-0 bottom-0 border-l border-studio-borderSubtle pl-1 flex items-center text-[10px] font-timecode text-studio-muted"
                >
                  {formatTimecode(sec, fps).slice(0, 8)}
                </div>
              ))}

              {/* Chapter & Beat Markers */}
              {timeline.markers.map((m) => (
                <div
                  key={m.id}
                  style={{ left: secondsToPixels(m.timeSec, zoom) }}
                  title={m.label}
                  className="absolute bottom-0 w-2 h-2 -translate-x-1/2 rotate-45 bg-amber-500"
                />
              ))}
            </div>
          </div>

          {/* Tracks */}
          {timeline.tracks.map((track) => {
            const colors = palette.trackColors[track.type];
            return (
              <div
                key={track.id}
                style={{ height: track.height }}
                className="flex border-b border-studio-borderSubtle"
              >
                {/* Sticky Track Header */}
                <div
                  style={{ width: TRACK_HEADER_WIDTH }}
                  className="sticky left-0 z-10 bg-studio-surface border-r border-studio-border px-2.5 flex items-center justify-between gap-1 shrink-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: colors.badge }}
                      />
                      <span className="text-[11px] font-medium truncate">{track.name}</span>
                    </div>
                    {track.type === 'music_sfx' && (
                      <button
                        type="button"
                        onClick={() => toggleTrackAutoDucking(track.id)}
                        className={`mt-0.5 text-[9px] px-1 rounded border ${
                          track.autoDucking?.enabled
                            ? 'border-studio-blue text-studio-blue'
                            : 'border-studio-border text-studio-muted'
                        }`}
                      >
                        Auto-Duck
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 text-studio-muted">
                    <button
                      type="button"
                      onClick={() => toggleTrackFlag(track.id, 'solo')}
                      className={`px-1 py-0.5 text-[9px] font-bold rounded border ${
                        track.solo
                          ? 'border-studio-blue text-studio-blue bg-studio-panel'
                          : 'border-transparent text-studio-muted hover:text-studio-text'
                      }`}
                      title="Solo Track"
                    >
                      S
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTrackFlag(track.id, 'muted')}
                      className={`p-1 rounded hover:text-studio-text ${
                        track.muted ? 'text-red-400' : ''
                      }`}
                      title="Mute Track"
                    >
                      {track.muted ? (
                        <VolumeX className="w-3 h-3" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTrackFlag(track.id, 'hidden')}
                      className="p-1 rounded hover:text-studio-text"
                      title="Hide Track"
                    >
                      {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTrackFlag(track.id, 'locked')}
                      className={`p-1 rounded hover:text-studio-text ${
                        track.locked ? 'text-amber-500' : ''
                      }`}
                      title="Lock Track"
                    >
                      {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* Track Lane */}
                <div
                  className="relative flex-1 bg-studio-track"
                  onDoubleClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setPlayheadSec(pixelsToSeconds(e.clientX - rect.left, zoom));
                  }}
                >
                  {track.clips.map((clip, clipIdx) => {
                    const leftPx = secondsToPixels(clip.startTimeSec, zoom);
                    const widthPx = Math.max(24, secondsToPixels(clip.durationSec, zoom));
                    const isSelected = selectedClipId === clip.id;
                    const nextClip =
                      track.type === 'video' ? track.clips[clipIdx + 1] : undefined;
                    const hasJunctionTransition =
                      clip.transitionOut?.type && clip.transitionOut.type !== 'none' && clip.transitionOut.type !== 'cut';

                    return (
                      <div key={clip.id} className="contents">
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          selectClip(clip.id, track.id);
                        }}
                        onPointerDown={(e) => {
                          if (track.locked) return;
                          e.stopPropagation();
                          selectClip(clip.id, track.id);
                          setClipDrag({
                            clipId: clip.id,
                            mode: 'move',
                            startX: e.clientX,
                            origStart: clip.startTimeSec,
                            origDuration: clip.durationSec,
                            origSourceIn: clip.sourceInSec,
                          });
                        }}
                        style={{
                          left: leftPx,
                          width: widthPx,
                          backgroundColor: colors.bg,
                          borderColor: isSelected ? '#FFFFFF' : colors.border,
                        }}
                        className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 flex items-center justify-between overflow-hidden cursor-grab active:cursor-grabbing ${
                          isSelected ? 'ring-1 ring-white/80 z-10' : ''
                        }`}
                      >
                        {/* Left Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            if (track.locked) return;
                            e.stopPropagation();
                            setClipDrag({
                              clipId: clip.id,
                              mode: 'trim_left',
                              startX: e.clientX,
                              origStart: clip.startTimeSec,
                              origDuration: clip.durationSec,
                              origSourceIn: clip.sourceInSec,
                            });
                          }}
                          className="absolute left-0 inset-y-0 w-1.5 cursor-ew-resize hover:bg-white/40"
                        />

                        <div className="min-w-0 flex-1 px-1">
                          <div className="text-[11px] font-medium text-white truncate">
                            {clip.name}
                          </div>
                          {clip.audio?.waveformPeaks && (
                            <div className="flex items-end gap-px h-2.5 mt-0.5 opacity-80">
                              {clip.audio.waveformPeaks.slice(0, 24).map((p, idx) => (
                                <span
                                  key={idx}
                                  className="flex-1 bg-white/70 rounded-t-[1px]"
                                  style={{ height: `${Math.max(15, Math.round(p * 100))}%` }}
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Keyframe Diamonds plotted at clip-local timestamps */}
                        {clip.keyframes.map((kf) => (
                          <span
                            key={kf.id}
                            title={`${kf.property} keyframe @ ${kf.timeSec.toFixed(1)}s`}
                            style={{
                              left: `${Math.max(4, Math.min(96, (kf.timeSec / Math.max(0.1, clip.durationSec)) * 100))}%`,
                            }}
                            className="pointer-events-none absolute bottom-1 w-2 h-2 -translate-x-1/2 rotate-45 bg-amber-400 border border-black/60"
                          />
                        ))}

                        {/* Right Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            if (track.locked) return;
                            e.stopPropagation();
                            setClipDrag({
                              clipId: clip.id,
                              mode: 'trim_right',
                              startX: e.clientX,
                              origStart: clip.startTimeSec,
                              origDuration: clip.durationSec,
                              origSourceIn: clip.sourceInSec,
                            });
                          }}
                          className="absolute right-0 inset-y-0 w-1.5 cursor-ew-resize hover:bg-white/40"
                        />
                      </div>

                      {/* CapCut / VN Clip-to-Clip Transition Junction Badge */}
                      {nextClip && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const cycle = ['cross_dissolve', 'slide_left', 'zoom_in', 'wipe', 'cut'] as const;
                            const cur = clip.transitionOut?.type ?? 'cut';
                            const nextType = cycle[(cycle.indexOf(cur as (typeof cycle)[number]) + 1) % cycle.length] ?? 'cross_dissolve';
                            updateClip(clip.id, (c) => ({
                              ...c,
                              transitionOut: { type: nextType, durationSec: 0.5, easing: 'easeInOut' },
                            }));
                          }}
                          style={{ left: leftPx + widthPx - 8 }}
                          title={`Transition: ${(clip.transitionOut?.type ?? 'cut').replace(/_/g, ' ')} (click to cycle)`}
                          className={`absolute top-1/2 -translate-y-1/2 z-20 w-4 h-4 rounded-sm border text-[9px] font-bold flex items-center justify-center ${
                            hasJunctionTransition
                              ? 'bg-studio-blue text-white border-white'
                              : 'bg-studio-panel text-studio-secondary border-studio-border hover:border-white'
                          }`}
                        >
                          {hasJunctionTransition ? '◧' : '+'}
                        </button>
                      )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Playhead Red Vertical Indicator */}
          <div
            style={{ left: TRACK_HEADER_WIDTH + secondsToPixels(playheadSec, zoom) }}
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-studio-playhead"
          >
            <div className="w-2.5 h-3 -translate-x-1/2 bg-studio-playhead rounded-b-sm" />
          </div>
        </div>
      </div>
    </section>
  );
}

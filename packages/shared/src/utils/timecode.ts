import type { FrameRate } from '../types/common';
import { MAX_VIDEO_DURATION_SEC } from '../types/common';

/**
 * Formats seconds into frame-accurate studio timecode: HH:MM:SS:FF (e.g. 00:08:45:12)
 */
export function formatTimecode(seconds: number, fps: FrameRate = 30): string {
  const safeSeconds = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalFrames = Math.round(safeSeconds * fps);
  const frames = totalFrames % fps;
  const totalWholeSeconds = Math.floor(totalFrames / fps);
  const secs = totalWholeSeconds % 60;
  const totalMinutes = Math.floor(totalWholeSeconds / 60);
  const mins = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

/**
 * Formats seconds into compact MM:SS display (e.g. 14:32) for script pacing headers.
 */
export function formatDurationMMSS(seconds: number): string {
  const safeSeconds = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Parses HH:MM:SS:FF or MM:SS timecode strings back to seconds.
 */
export function parseTimecode(timecode: string, fps: FrameRate = 30): number {
  const parts = timecode
    .trim()
    .split(':')
    .map((segment) => Number.parseInt(segment, 10));

  if (parts.some((n) => Number.isNaN(n) || n < 0)) {
    return 0;
  }

  if (parts.length === 4) {
    const [hours = 0, mins = 0, secs = 0, frames = 0] = parts;
    return hours * 3600 + mins * 60 + secs + frames / fps;
  }

  if (parts.length === 3) {
    const [hours = 0, mins = 0, secs = 0] = parts;
    return hours * 3600 + mins * 60 + secs;
  }

  if (parts.length === 2) {
    const [mins = 0, secs = 0] = parts;
    return mins * 60 + secs;
  }

  return parts[0] ?? 0;
}

/**
 * Snaps any timestamp to the nearest frame boundary for frame-accurate edits.
 */
export function snapToFrame(seconds: number, fps: FrameRate = 30): number {
  const clamped = Math.max(0, Math.min(MAX_VIDEO_DURATION_SEC, seconds));
  return Math.round(clamped * fps) / fps;
}

/**
 * Magnetic snapping to playhead, neighboring clip edges, or audio beat markers.
 */
export function snapToNearestTarget(
  seconds: number,
  targets: number[],
  thresholdSec = 0.15
): { snappedSec: number; didSnap: boolean; matchedTarget?: number } {
  let closestTarget: number | undefined;
  let minDelta = thresholdSec;

  for (const target of targets) {
    const delta = Math.abs(seconds - target);
    if (delta <= minDelta) {
      minDelta = delta;
      closestTarget = target;
    }
  }

  if (closestTarget !== undefined) {
    return { snappedSec: closestTarget, didSnap: true, matchedTarget: closestTarget };
  }

  return { snappedSec: seconds, didSnap: false };
}

export function secondsToPixels(seconds: number, zoomPixelsPerSec: number): number {
  return Math.max(0, seconds) * Math.max(1, zoomPixelsPerSec);
}

export function pixelsToSeconds(pixels: number, zoomPixelsPerSec: number): number {
  return Math.max(0, pixels) / Math.max(1, zoomPixelsPerSec);
}

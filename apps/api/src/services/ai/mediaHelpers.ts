import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AspectRatio } from '@frameline/shared';
import { env } from '../../config/env';

const execFileAsync = promisify(execFile);

let cachedFfmpegAvailable: boolean | null = null;

export function getStorageRoot(): string {
  return path.resolve(process.cwd(), env.storageDir);
}

export async function ensureStorageSubdir(...segments: string[]): Promise<string> {
  const dir = path.join(getStorageRoot(), ...segments);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function isFfmpegAvailable(): Promise<boolean> {
  if (cachedFfmpegAvailable !== null) return cachedFfmpegAvailable;
  try {
    await execFileAsync(env.ffmpegPath, ['-version'], { timeout: 5000 });
    cachedFfmpegAvailable = true;
  } catch {
    cachedFfmpegAvailable = false;
  }
  return cachedFfmpegAvailable;
}

export async function runFfmpeg(args: string[], timeoutMs = 120000): Promise<void> {
  await execFileAsync(env.ffmpegPath, args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });
}

export function getPreviewDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 360, height: 640 };
    case '1:1':
      return { width: 480, height: 480 };
    case '4:5':
      return { width: 400, height: 500 };
    case '21:9':
      return { width: 672, height: 288 };
    case '16:9':
    default:
      return { width: 640, height: 360 };
  }
}

const STUDIO_SCENE_SWATCHES = [
  '0x1E293B',
  '0x1E3A5F',
  '0x173E3B',
  '0x2A2D3E',
  '0x2F293B',
  '0x263238',
];

/**
 * Generates a real, playable H.264 MP4 preview clip via local FFmpeg (ultrafast matte studio frame
 * with subtle animated studio progress bar and framing lines — zero fontconfig dependencies).
 */
export async function generateSyntheticSceneMp4(options: {
  outputPath: string;
  width: number;
  height: number;
  durationSec: number;
  fps: number;
  sceneIndex: number;
}): Promise<boolean> {
  const available = await isFfmpegAvailable();
  if (!available) return false;

  const swatch = STUDIO_SCENE_SWATCHES[options.sceneIndex % STUDIO_SCENE_SWATCHES.length] ?? '0x1E293B';
  // Keep mock scene clips lightweight (cap individual preview generation at 12s while preserving full metadata duration)
  const renderDuration = Math.max(1.5, Math.min(12, options.durationSec));
  const safeFps = Math.min(30, Math.max(24, options.fps));

  const filterGraph = [
    `color=c=${swatch}:s=${options.width}x${options.height}:r=${safeFps}:d=${renderDuration}`,
    `drawbox=x=20:y=20:w=iw-40:h=ih-40:color=0xFFFFFF@0.12:t=2`,
    `drawbox=x=20:y=ih-28:w=iw-40:h=4:color=0x2563EB@0.95:t=fill`,
  ].join(',');

  await runFfmpeg([
    '-y',
    '-f',
    'lavfi',
    '-i',
    filterGraph,
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-tune',
    'stillimage',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    options.outputPath,
  ]);

  return true;
}

/**
 * Generates a real playable 16-bit PCM WAV voiceover file (soft studio reference cadence)
 * without requiring external audio codecs or paid TTS keys.
 */
export async function generateSyntheticVoiceWav(options: {
  outputPath: string;
  durationSec: number;
  seed?: number;
}): Promise<{ waveformPeaks: number[]; fileSizeBytes: number }> {
  const sampleRate = 16000;
  const clampedDuration = Math.max(1, Math.min(30, options.durationSec));
  const numSamples = Math.floor(sampleRate * clampedDuration);
  const dataSize = numSamples * 2; // 16-bit mono
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF/WAVE header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buffer.writeUInt16LE(2, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const baseFreq = 190 + ((options.seed ?? 17) % 90);
  const peakBuckets = 48;
  const samplesPerBucket = Math.max(1, Math.floor(numSamples / peakBuckets));
  const peaks = new Array<number>(peakBuckets).fill(0);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    // Soft speech-like amplitude envelope (syllable bursts + natural breath pauses)
    const syllable = Math.max(0, Math.sin(2 * Math.PI * 3.1 * t) * 0.65 + 0.35);
    const phrasePause = Math.sin(2 * Math.PI * 0.45 * t) > -0.65 ? 1 : 0.1;
    const envelope = syllable * phrasePause;
    const wave =
      Math.sin(2 * Math.PI * baseFreq * t) * 0.5 +
      Math.sin(2 * Math.PI * baseFreq * 1.5 * t) * 0.25;
    const sampleVal = Math.max(-1, Math.min(1, wave * envelope * 0.22));
    buffer.writeInt16LE(Math.round(sampleVal * 32767), 44 + i * 2);

    const bucket = Math.min(peakBuckets - 1, Math.floor(i / samplesPerBucket));
    peaks[bucket] = Math.max(peaks[bucket] ?? 0, Math.abs(sampleVal) * 4.2);
  }

  await fs.writeFile(options.outputPath, buffer);
  const normalizedPeaks = peaks.map((p) => Math.min(1, Math.round(p * 100) / 100));
  return { waveformPeaks: normalizedPeaks, fileSizeBytes: buffer.length };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates a crisp Matte Studio SVG scene slate thumbnail (no neon, high contrast typography).
 */
export async function generateSceneThumbnailSvg(options: {
  outputPath: string;
  sceneTitle: string;
  shotType: string;
  movement: string;
  characterHandles: string[];
  durationSec: number;
  width: number;
  height: number;
  sceneIndex: number;
}): Promise<void> {
  const palette = ['#1E293B', '#1E3A5F', '#173E3B', '#27272A', '#26294F', '#2B313B'];
  const bg = palette[options.sceneIndex % palette.length] ?? '#1E293B';
  const badgeText =
    options.characterHandles.length > 0
      ? options.characterHandles.map((h) => `@${h}`).join('  ')
      : 'Narrator';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${options.width}" height="${options.height}" viewBox="0 0 ${options.width} ${options.height}">
  <rect width="100%" height="100%" fill="${bg}"/>
  <rect x="16" y="16" width="${options.width - 32}" height="${options.height - 32}" rx="8" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5"/>
  <rect x="28" y="28" width="96" height="24" rx="4" fill="#2563EB"/>
  <text x="76" y="44" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#FFFFFF" text-anchor="middle">SCENE ${options.sceneIndex + 1}</text>
  <text x="${options.width - 32}" y="44" font-family="JetBrains Mono, monospace" font-size="12" fill="#E4E4E7" text-anchor="end">${options.durationSec.toFixed(1)}s</text>
  <text x="28" y="${Math.round(options.height * 0.56)}" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700" fill="#F4F4F5">${escapeXml(options.sceneTitle.slice(0, 36))}</text>
  <text x="28" y="${Math.round(options.height * 0.56) + 26}" font-family="Inter, Arial, sans-serif" font-size="12" fill="#A1A1AA">${escapeXml(options.shotType.replace(/_/g, ' '))} · ${escapeXml(options.movement.replace(/_/g, ' '))}</text>
  <text x="28" y="${options.height - 32}" font-family="JetBrains Mono, monospace" font-size="11" fill="#D4D4D8">${escapeXml(badgeText.slice(0, 48))}</text>
</svg>`;

  await fs.writeFile(options.outputPath, svg, 'utf8');
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_VIDEO_DURATION_SEC,
  SPEED_CURVE_PRESETS,
  STUDIO_DARK_THEME,
  autoBreakdownScript,
  calculateScriptPacing,
  computeMagicResizeTransform,
  createDefaultTransform,
  evaluateKeyframes,
  evaluateSpeedCurve,
  extractCharacterMentions,
  formatTimecode,
  parseTimecode,
  stripFillerWords,
} from '../index';

test('formatTimecode & parseTimecode round-trip accurately at 30fps and 60fps', () => {
  const formatted30 = formatTimecode(525.4, 30); // 00:08:45:12
  assert.equal(formatted30, '00:08:45:12');
  assert.ok(Math.abs(parseTimecode(formatted30, 30) - 525.4) < 0.01);

  const max20Min = formatTimecode(MAX_VIDEO_DURATION_SEC, 60);
  assert.equal(max20Min, '00:20:00:00');
});

test('autoBreakdownScript handles 20-minute cap, chapters, and @Character mentions', () => {
  const script = [
    '# Opening Hook',
    '@Aarav steps onto the quiet coastal dock at sunrise. The harbor fog drifts across the weathered fishing boats while @Meera checks the telemetry tablet.',
    '# Technical Discovery',
    'They inspect the autonomous underwater drone before launching it into the bay. Every sensor flashes green as the sonar map renders in real time.',
  ].join('\n');

  const result = autoBreakdownScript(script, {
    language: 'en',
    wordsPerMinute: 140,
    minBeatSec: 5,
    maxBeatSec: 10,
  });

  assert.ok(result.scenes.length >= 2);
  assert.equal(result.chapters.length, 2);
  assert.deepEqual(result.detectedCharacterHandles, ['Aarav', 'Meera']);
  assert.equal(result.pacing.maxAllowedDurationSec, 1200);
  assert.equal(result.pacing.exceedsLimit, false);
});

test('calculateScriptPacing detects when narration exceeds 20 minutes', () => {
  const longScene = {
    id: 'scene_long',
    order: 0,
    narrationText: Array.from({ length: 3200 }, () => 'story').join(' '),
  };

  const summary = calculateScriptPacing([longScene], { language: 'en', wordsPerMinute: 140 });
  assert.equal(summary.exceedsLimit, true);
  assert.ok(summary.totalDurationSec > MAX_VIDEO_DURATION_SEC);
  assert.ok(summary.warnings.length > 0);
});

test('extractCharacterMentions and stripFillerWords work cleanly', () => {
  const mentions = extractCharacterMentions('Talk with @Aarav and @Meera, then @aarav again.');
  assert.deepEqual(mentions, ['Aarav', 'Meera']);

  const cleaned = stripFillerWords('So um we basically uh built a studio editor.');
  assert.equal(cleaned.removedCount, 2);
  assert.equal(cleaned.cleanedText, 'So we basically built a studio editor.');
});

test('evaluateKeyframes, evaluateSpeedCurve, and Magic Resize compute deterministic values', () => {
  const midOpacity = evaluateKeyframes(
    [
      { id: 'k1', timeSec: 0, property: 'opacity', value: 0, easing: 'linear' },
      { id: 'k2', timeSec: 2, property: 'opacity', value: 1, easing: 'linear' },
    ],
    'opacity',
    1,
    1
  );
  assert.equal(midOpacity, 0.5);

  const heroMidSpeed = evaluateSpeedCurve(
    {
      mode: 'curve',
      preset: 'hero',
      points: SPEED_CURVE_PRESETS.hero.points,
      opticalFlow: true,
      keepAudioPitch: true,
    },
    0.5
  );
  assert.equal(heroMidSpeed, 0.4);

  const overlay = { ...createDefaultTransform(2), x: 0.95, y: 0.95, width: 0.4, height: 0.15 };
  const resized = computeMagicResizeTransform(overlay, '16:9', '9:16', true);
  // Clamped safely away from Reels bottom/right UI chrome
  assert.ok(resized.y < 0.85);
  assert.ok(resized.x < 0.9);
  assert.equal(STUDIO_DARK_THEME.background, '#121214');
});

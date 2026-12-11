import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_VIDEO_DURATION_SEC, SPEED_CURVE_PRESETS } from '@frameline/shared';
import mongoose from 'mongoose';
import {
  BrandKitModel,
  CharacterModel,
  JobModel,
  MediaAssetModel,
  ProjectModel,
  UserModel,
} from '../models';

test('UserModel validates cleanly and strips passwordHash in JSON output', () => {
  const user = new UserModel({
    email: 'Director@FrameLine.io',
    name: 'Aarav Sen',
    passwordHash: '$2a$10$mockhashedpasswordvalue',
  });

  assert.equal(user.validateSync(), undefined);
  const serialized = user.toJSON() as Record<string, unknown>;
  assert.equal(serialized.email, 'director@frameline.io');
  assert.equal(serialized.passwordHash, undefined);
  assert.ok(typeof serialized.id === 'string');
});

test('CharacterModel auto-normalizes @handle and locks visual seed + voice profile', () => {
  const userId = new mongoose.Types.ObjectId();
  const character = new CharacterModel({
    userId,
    name: 'Dr. Meera Das',
    handle: '@Dr. Meera!!',
    descriptionPrompt: 'South Asian marine robotics researcher in navy field jacket',
    voiceId: 'fl_en_in_rohan',
    voiceLanguage: 'en',
  });

  assert.equal(character.validateSync(), undefined);
  assert.equal(character.handle, 'Dr_Meera');
  assert.equal(character.handleLower, 'dr_meera');
  assert.ok(character.visualSeed >= 100000);
});

test('ProjectModel initializes 6-track hybrid timeline and enforces 20-minute ceiling', () => {
  const userId = new mongoose.Types.ObjectId();
  const project = new ProjectModel({
    userId,
    title: 'Coastal Autonomy Documentary',
    aspectRatio: '16:9',
    fps: 30,
    resolution: '1080p',
    scriptConfig: {
      rawScript: '# Intro\n@Dr_Meera prepares the rover at dawn.',
      scriptLanguage: 'en',
      voiceoverLanguage: 'hi',
      subtitleLanguage: 'or',
      targetDurationSec: MAX_VIDEO_DURATION_SEC,
    },
    scenes: [
      {
        id: 'scene_1',
        order: 0,
        title: 'Harbor Opening',
        narrationText: '@Dr_Meera checks the sonar link.',
        visualPrompt: 'Wide harbor sunrise shot',
        characterHandles: ['Dr_Meera'],
        estimatedDurationSec: 8,
        camera: {
          shotType: 'establishing_wide',
          movement: 'dolly_in',
          motionIntensity: 5,
          lightingMood: 'golden_hour',
          lensMm: 24,
        },
      },
    ],
  });

  assert.equal(project.validateSync(), undefined);
  assert.equal(project.timeline.tracks.length, 6);
  assert.equal(project.scriptConfig.targetDurationSec, 1200);

  // Add a pro clip with VN/CapCut speed curve, LUT color grade, chroma key, mask, and keyframes
  project.timeline.tracks[3]!.clips.push({
    id: 'clip_1',
    trackId: 'track_video_main',
    kind: 'video',
    name: 'Harbor Opening',
    startTimeSec: 0,
    durationSec: 8,
    sourceInSec: 0,
    sourceOutSec: 8,
    speed: 1,
    speedCurve: {
      mode: 'curve',
      preset: 'hero',
      points: SPEED_CURVE_PRESETS.hero.points,
      opticalFlow: true,
      keepAudioPitch: true,
    },
    transform: {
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
      zIndex: 1,
      anchorX: 0.5,
      anchorY: 0.5,
    },
    keyframes: [{ id: 'kf_1', timeSec: 0, property: 'scaleX', value: 1.0, easing: 'easeInOut' }],
    colorGrade: {
      lutId: 'cinema_warm',
      lutIntensity: 85,
      exposure: 4,
      contrast: 10,
      saturation: -4,
      temperature: 12,
      tint: 0,
      highlights: -8,
      shadows: 6,
      vignette: 14,
      sharpen: 8,
    },
    chromaKey: {
      enabled: false,
      keyColor: '#00B140',
      intensity: 35,
      smoothness: 20,
      spillSuppression: 30,
    },
    mask: {
      type: 'none',
      centerX: 0.5,
      centerY: 0.5,
      width: 0.5,
      height: 0.5,
      rotation: 0,
      feather: 10,
      invert: false,
    },
    blendMode: 'normal',
  });

  assert.equal(project.validateSync(), undefined);

  // Reject durations exceeding the 20-minute cap (1200s)
  project.scriptConfig.targetDurationSec = 1500;
  const err = project.validateSync();
  assert.ok(err !== undefined);
});

test('BrandKitModel, MediaAssetModel, and JobModel validate cleanly', () => {
  const userId = new mongoose.Types.ObjectId();
  const projectId = new mongoose.Types.ObjectId();

  const kit = new BrandKitModel({ userId, name: 'FrameLine Editorial' });
  const asset = new MediaAssetModel({
    userId,
    projectId,
    type: 'audio',
    name: 'Ambient Score.wav',
    url: '/storage/ambient.wav',
    mimeType: 'audio/wav',
    sizeBytes: 4200000,
    durationSec: 185,
    beatMarkers: [0.5, 1.0, 1.5, 2.0],
  });
  const job = new JobModel({
    userId,
    projectId,
    type: 'project_export',
    provider: 'ffmpeg-local',
    payload: { resolution: '4k', fps: 60 },
  });

  assert.equal(kit.validateSync(), undefined);
  assert.equal(asset.validateSync(), undefined);
  assert.equal(job.validateSync(), undefined);
});

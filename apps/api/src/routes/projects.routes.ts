import type { AspectRatio, LanguageCode, Project } from '@frameline/shared';
import {
  MAX_VIDEO_DURATION_SEC,
  PROJECT_TEMPLATES,
  computeMagicResizeTransform,
  stripFillerWords,
} from '@frameline/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';
import { getAIAdapters } from '../services/ai';
import { jobQueue } from '../services/queue/jobQueue';
import { syncEventBus } from '../services/sync/syncEvents';

const router = Router();

const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(140),
  description: z.string().trim().max(1000).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5', '21:9']).optional(),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]).optional(),
  resolution: z.enum(['720p', '1080p', '2k', '4k']).optional(),
  templateId: z.string().trim().optional(),
  brandKitId: z.string().trim().optional(),
  scriptLanguage: z.string().min(2).max(5).optional(),
  voiceoverLanguage: z.string().min(2).max(5).optional(),
  subtitleLanguage: z.string().min(2).max(5).optional(),
});

const breakdownSchema = z.object({
  rawScript: z.string().trim().min(5, 'Enter at least one sentence of script text').max(80000),
  scriptLanguage: z.string().min(2).max(5).default('en'),
  voiceoverLanguage: z.string().min(2).max(5).default('en'),
  voiceoverAccent: z.string().optional(),
  subtitleLanguage: z.string().min(2).max(5).default('en'),
  targetWordsPerMinute: z.number().min(80).max(240).optional(),
  minBeatSec: z.number().min(3).max(15).optional(),
  maxBeatSec: z.number().min(5).max(30).optional(),
  autoRemoveFillers: z.boolean().optional(),
  bilingualSubtitles: z.boolean().optional(),
});

const magicResizeSchema = z.object({
  targetAspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5', '21:9']),
});

const captionsRequestSchema = z.object({
  subtitleLanguage: z.string().min(2).max(5).optional(),
  bilingual: z.boolean().optional(),
});

const exportRequestSchema = z.object({
  resolution: z.enum(['720p', '1080p', '2k', '4k']).optional(),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]).optional(),
  format: z.enum(['mp4', 'webm', 'mov']).optional(),
  codec: z.enum(['h264', 'h265', 'vp9']).optional(),
  videoBitrateKbps: z.number().min(1000).max(80000).optional(),
  audioBitrateKbps: z.number().min(96).max(512).optional(),
  normalizeLoudnessLufs: z.number().min(-24).max(-8).optional(),
  captionMode: z.enum(['none', 'burn_in', 'srt', 'vtt']).optional(),
  subtitleLanguage: z.string().min(2).max(5).optional(),
  includeChapters: z.boolean().optional(),
  includeWatermark: z.boolean().optional(),
});

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const projects = await getStore().listProjects(req.auth!.userId);
    res.json({ success: true, data: projects });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createProjectSchema.parse(req.body);
    const template = input.templateId
      ? PROJECT_TEMPLATES.find((t) => t.id === input.templateId)
      : undefined;

    const project = await getStore().createProject(req.auth!.userId, {
      title: input.title,
      description: input.description ?? template?.description,
      aspectRatio: input.aspectRatio ?? template?.aspectRatio ?? '16:9',
      fps: input.fps ?? template?.fps ?? 30,
      resolution: input.resolution ?? '1080p',
      templateId: template?.id,
      brandKitId: input.brandKitId,
      scriptConfig: {
        rawScript: '',
        scriptLanguage: (input.scriptLanguage ?? 'en') as LanguageCode,
        voiceoverLanguage: (input.voiceoverLanguage ?? 'en') as LanguageCode,
        subtitleLanguage: (input.subtitleLanguage ?? 'en') as LanguageCode,
        targetWordsPerMinute: 140,
        targetDurationSec: Math.min(
          MAX_VIDEO_DURATION_SEC,
          template?.recommendedDurationSec ?? 600
        ),
        autoRemoveFillers: true,
        autoTrimSilenceMs: 750,
        bilingualSubtitles: false,
      },
    });

    res.status(201).json({ success: true, data: project });
  })
);

router.get(
  '/:projectId',
  asyncHandler(async (req, res) => {
    const project = await getStore().getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    res.json({ success: true, data: project });
  })
);

router.patch(
  '/:projectId',
  asyncHandler(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const device = body.device === 'mobile' ? 'mobile' : 'web';
    const expectedSyncVersion =
      typeof body.expectedSyncVersion === 'number' ? body.expectedSyncVersion : undefined;

    // Enforce 20-minute ceiling if targetDurationSec was updated
    if (
      body.scriptConfig &&
      typeof body.scriptConfig === 'object' &&
      'targetDurationSec' in body.scriptConfig &&
      Number((body.scriptConfig as { targetDurationSec?: number }).targetDurationSec) >
        MAX_VIDEO_DURATION_SEC
    ) {
      throw new AppError(
        `Project duration cannot exceed ${MAX_VIDEO_DURATION_SEC / 60} minutes (${MAX_VIDEO_DURATION_SEC}s).`,
        400,
        'MAX_DURATION_EXCEEDED'
      );
    }

    const updated = await getStore().updateProject(req.auth!.userId, String(req.params.projectId), {
      ...(body as Partial<Project>),
      lastEditedByDevice: device,
      expectedSyncVersion,
    });

    if (!updated) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    syncEventBus.emitProjectUpdated(updated);
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/:projectId/sync-status',
  asyncHandler(async (req, res) => {
    const project = await getStore().getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    res.json({
      success: true,
      data: {
        projectId: project.id,
        syncVersion: project.syncVersion,
        lastEditedByDevice: project.lastEditedByDevice ?? 'web',
        updatedAt: project.updatedAt,
      },
    });
  })
);

router.get(
  '/:projectId/events',
  asyncHandler(async (req, res) => {
    const project = await getStore().getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName: string, data: unknown) => {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('connected', {
      projectId: project.id,
      syncVersion: project.syncVersion,
      lastEditedByDevice: project.lastEditedByDevice ?? 'web',
    });

    const unsubscribe = syncEventBus.subscribeProject(project.id, (payload) => {
      sendEvent(payload.type, payload);
    });

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
      res.end();
    });
  })
);

router.delete(
  '/:projectId',
  asyncHandler(async (req, res) => {
    const deleted = await getStore().deleteProject(req.auth!.userId, String(req.params.projectId));
    if (!deleted) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    res.json({ success: true, data: { deleted: true } });
  })
);

/**
 * Canva-inspired Magic Resize: adapts aspect ratio and clamps overlay transforms to platform safe zones.
 */
router.post(
  '/:projectId/magic-resize',
  asyncHandler(async (req, res) => {
    const { targetAspectRatio } = magicResizeSchema.parse(req.body);
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    const fromRatio: AspectRatio = project.aspectRatio;
    const resizedTimeline = structuredClone(project.timeline);
    for (const track of resizedTimeline.tracks) {
      for (const clip of track.clips) {
        const isOverlay = track.type !== 'video';
        clip.transform = computeMagicResizeTransform(
          clip.transform,
          fromRatio,
          targetAspectRatio,
          isOverlay
        );
      }
    }

    const updated = await store.updateProject(req.auth!.userId, project.id, {
      aspectRatio: targetAspectRatio,
      timeline: resizedTimeline,
    });

    if (updated) syncEventBus.emitProjectUpdated(updated);
    res.json({ success: true, data: updated });
  })
);

/**
 * One-click Auto-Scene Breakdown (up to 20 minutes): splits raw script into timed 5–10s beats,
 * locks matched @CharacterName IDs from the user's Character Library, and generates Chapter Markers.
 */
router.post(
  '/:projectId/script/breakdown',
  asyncHandler(async (req, res) => {
    const input = breakdownSchema.parse(req.body);
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    const shouldCleanFillers = input.autoRemoveFillers ?? project.scriptConfig.autoRemoveFillers;
    const cleanedScript = shouldCleanFillers
      ? stripFillerWords(input.rawScript).cleanedText
      : input.rawScript;

    const adapters = getAIAdapters();
    const breakdown = await adapters.llm.breakdownScript(cleanedScript, {
      language: input.scriptLanguage as LanguageCode,
      wordsPerMinute: input.targetWordsPerMinute ?? project.scriptConfig.targetWordsPerMinute,
      minBeatSec: input.minBeatSec ?? 5,
      maxBeatSec: input.maxBeatSec ?? 10,
      maxTotalDurationSec: MAX_VIDEO_DURATION_SEC,
    });

    // Resolve all detected @CharacterName handles against the user's synced Character Library
    const matchedCharacters = await store.findCharactersByHandles(
      req.auth!.userId,
      breakdown.detectedCharacterHandles
    );
    const handleToCharacter = new Map(
      matchedCharacters.map((c) => [c.handle.toLowerCase(), c])
    );

    const hydratedScenes = breakdown.scenes.map((scene) => {
      const linkedChars = scene.characterHandles
        .map((h) => handleToCharacter.get(h.toLowerCase()))
        .filter((c): c is NonNullable<typeof c> => Boolean(c));

      const lockedPromptNotes = linkedChars
        .map((c) => `${c.name} (@${c.handle}): ${c.descriptionPrompt}`)
        .join(' | ');

      return {
        ...scene,
        characterIds: linkedChars.map((c) => c.id),
        voiceId: linkedChars[0]?.voiceId,
        visualPrompt: lockedPromptNotes
          ? `${scene.visualPrompt} [Character Lock: ${lockedPromptNotes}]`
          : scene.visualPrompt,
      };
    });

    const updatedProject = await store.updateProject(req.auth!.userId, project.id, {
      scriptConfig: {
        ...project.scriptConfig,
        rawScript: input.rawScript,
        scriptLanguage: input.scriptLanguage as LanguageCode,
        voiceoverLanguage: input.voiceoverLanguage as LanguageCode,
        voiceoverAccent: input.voiceoverAccent ?? project.scriptConfig.voiceoverAccent,
        subtitleLanguage: input.subtitleLanguage as LanguageCode,
        targetWordsPerMinute:
          input.targetWordsPerMinute ?? project.scriptConfig.targetWordsPerMinute,
        autoRemoveFillers: shouldCleanFillers,
        bilingualSubtitles: input.bilingualSubtitles ?? project.scriptConfig.bilingualSubtitles,
      },
      scenes: hydratedScenes,
      chapters: breakdown.chapters,
    });

    if (updatedProject) syncEventBus.emitProjectUpdated(updatedProject);

    res.json({
      success: true,
      data: {
        project: updatedProject,
        scenes: hydratedScenes,
        chapters: breakdown.chapters,
        pacing: breakdown.pacing,
        matchedCharacters,
      },
    });
  })
);

router.post(
  '/:projectId/scenes/:sceneId/generate',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    const sceneId = String(req.params.sceneId);
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) throw new AppError('Scene not found in project.', 404, 'SCENE_NOT_FOUND');

    const job = await jobQueue.enqueue({
      userId: req.auth!.userId,
      projectId: project.id,
      sceneId,
      type: 'scene_video_generation',
    });

    res.status(202).json({ success: true, data: job });
  })
);

router.post(
  '/:projectId/scenes/generate-all',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    if (project.scenes.length === 0) {
      throw new AppError(
        'Break down your script into scenes before generating video clips.',
        400,
        'NO_SCENES'
      );
    }

    const job = await jobQueue.enqueue({
      userId: req.auth!.userId,
      projectId: project.id,
      type: 'batch_scene_generation',
      payload: { sceneCount: project.scenes.length },
    });

    res.status(202).json({ success: true, data: job });
  })
);

router.post(
  '/:projectId/captions/generate',
  asyncHandler(async (req, res) => {
    const body = captionsRequestSchema.parse(req.body ?? {});
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    const job = await jobQueue.enqueue({
      userId: req.auth!.userId,
      projectId: project.id,
      type: 'auto_captions',
      payload: body,
    });

    res.status(202).json({ success: true, data: job });
  })
);

router.post(
  '/:projectId/export',
  asyncHandler(async (req, res) => {
    const exportOverrides = exportRequestSchema.parse(req.body ?? {});
    const store = getStore();
    const project = await store.getProjectById(req.auth!.userId, String(req.params.projectId));
    if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

    const job = await jobQueue.enqueue({
      userId: req.auth!.userId,
      projectId: project.id,
      type: 'project_export',
      provider: 'ffmpeg-cloud-render',
      payload: exportOverrides,
    });

    res.status(202).json({ success: true, data: job });
  })
);

router.get(
  '/:projectId/jobs',
  asyncHandler(async (req, res) => {
    const jobs = await getStore().listProjectJobs(req.auth!.userId, String(req.params.projectId));
    res.json({ success: true, data: jobs });
  })
);

export default router;

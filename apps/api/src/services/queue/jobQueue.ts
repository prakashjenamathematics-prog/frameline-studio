import type {
  ExportConfig,
  JobRecord,
  JobType,
  LanguageCode,
  Project,
  TimelineClip,
  TranscriptSegment,
} from '@frameline/shared';
import {
  CAPTION_STYLE_PRESETS,
  MAX_VIDEO_DURATION_SEC,
  SUPPORTED_LANGUAGES,
  calculateTimelineDuration,
  createDefaultTransform,
} from '@frameline/shared';
import { getStore } from '../../repositories/store';
import { buildLockedCharacterPayloads, getAIAdapters } from '../ai';
import { renderProjectWithFfmpeg } from '../render/ffmpegRenderer';
import { syncEventBus } from '../sync/syncEvents';

interface QueueItem {
  jobId: string;
}

function computeFitSceneDurations(scenes: Project['scenes']): number[] {
  const rawDurations = scenes.map((s) =>
    Math.max(0.5, s.lockedDurationSec ?? s.estimatedDurationSec ?? 6)
  );
  const rawTotal = rawDurations.reduce((sum, d) => sum + d, 0);
  if (rawTotal <= MAX_VIDEO_DURATION_SEC - 0.5) {
    return rawDurations;
  }
  const scale = (MAX_VIDEO_DURATION_SEC - 0.5) / rawTotal;
  return rawDurations.map((d) => Math.max(0.25, Math.floor(d * scale * 100) / 100));
}

/**
 * Synchronizes generated scenes onto the multi-track timeline (Main Video + Voiceover)
 * without overwriting user overlays on B-Roll, Text, or Music tracks.
 */
function syncScenesIntoTimeline(project: Project): Project['timeline'] {
  const timeline = structuredClone(project.timeline);
  const videoTrack = timeline.tracks.find((t) => t.type === 'video');
  const voiceTrack = timeline.tracks.find((t) => t.type === 'voiceover');

  const sortedScenes = [...project.scenes].sort((a, b) => a.order - b.order);
  const fittedDurations = computeFitSceneDurations(sortedScenes);
  let cursorSec = 0;

  const newVideoClips: TimelineClip[] = [];
  const newVoiceClips: TimelineClip[] = [];

  for (let i = 0; i < sortedScenes.length; i += 1) {
    const scene = sortedScenes[i]!;
    const remainingBudget = MAX_VIDEO_DURATION_SEC - cursorSec;
    if (remainingBudget < 0.25) break;
    const durationSec = Math.min(remainingBudget, fittedDurations[i] ?? 5);
    const startTimeSec = Math.round(cursorSec * 100) / 100;

    if (scene.generatedVideoUrl && videoTrack) {
      const existingClip = videoTrack.clips.find((c) => c.sceneId === scene.id);
      newVideoClips.push(
        existingClip
          ? {
              ...existingClip,
              mediaUrl: scene.generatedVideoUrl,
              thumbnailUrl: scene.thumbnailUrl,
              startTimeSec,
              durationSec,
              sourceOutSec: durationSec,
            }
          : {
              id: `clip_v_${scene.id}`,
              trackId: videoTrack.id,
              kind: 'video',
              name: scene.title,
              sceneId: scene.id,
              mediaUrl: scene.generatedVideoUrl,
              thumbnailUrl: scene.thumbnailUrl,
              startTimeSec,
              durationSec,
              sourceInSec: 0,
              sourceOutSec: durationSec,
              speed: 1,
              transform: createDefaultTransform(1),
              keyframes: [],
              blendMode: 'normal',
              transitionIn: { type: 'cross_dissolve', durationSec: 0.35, easing: 'easeInOut' },
            }
      );
    }

    if (scene.generatedAudioUrl && voiceTrack) {
      const existingVoice = voiceTrack.clips.find((c) => c.sceneId === scene.id);
      newVoiceClips.push(
        existingVoice
          ? {
              ...existingVoice,
              mediaUrl: scene.generatedAudioUrl,
              startTimeSec,
              durationSec,
              sourceOutSec: durationSec,
            }
          : {
              id: `clip_a_${scene.id}`,
              trackId: voiceTrack.id,
              kind: 'voiceover',
              name: `${scene.title} VO`,
              sceneId: scene.id,
              mediaUrl: scene.generatedAudioUrl,
              startTimeSec,
              durationSec,
              sourceInSec: 0,
              sourceOutSec: durationSec,
              speed: 1,
              transform: createDefaultTransform(1),
              keyframes: [],
              blendMode: 'normal',
              audio: {
                volume: 1,
                muted: false,
                fadeInSec: 0.08,
                fadeOutSec: 0.1,
                pitchSemitones: 0,
                studioSound: true,
                noiseReduction: 40,
                dialogueLeveler: true,
                beatMarkers: [],
              },
            }
      );
    }

    cursorSec += durationSec;
  }

  if (videoTrack && newVideoClips.length > 0) {
    // Keep manually added clips that aren't scene-bound, replace scene-bound clips in sequence
    const manualClips = videoTrack.clips
      .filter((c) => !c.sceneId && c.startTimeSec < MAX_VIDEO_DURATION_SEC)
      .map((c) => ({
        ...c,
        durationSec: Math.min(c.durationSec, MAX_VIDEO_DURATION_SEC - c.startTimeSec),
      }));
    videoTrack.clips = [...newVideoClips, ...manualClips];
  }

  if (voiceTrack && newVoiceClips.length > 0) {
    const manualVoice = voiceTrack.clips
      .filter((c) => !c.sceneId && c.startTimeSec < MAX_VIDEO_DURATION_SEC)
      .map((c) => ({
        ...c,
        durationSec: Math.min(c.durationSec, MAX_VIDEO_DURATION_SEC - c.startTimeSec),
      }));
    voiceTrack.clips = [...newVoiceClips, ...manualVoice];
  }

  // Sync chapter markers onto timeline markers
  const nonChapterMarkers = timeline.markers.filter((m) => m.type !== 'chapter');
  timeline.markers = [
    ...project.chapters
      .filter((c) => c.timeSec <= MAX_VIDEO_DURATION_SEC)
      .map((c) => ({
        id: `m_${c.id}`,
        timeSec: c.timeSec,
        label: c.title,
        type: 'chapter' as const,
        color: '#2563EB',
      })),
    ...nonChapterMarkers,
  ];

  timeline.durationSec = Math.min(
    MAX_VIDEO_DURATION_SEC,
    calculateTimelineDuration(timeline.tracks)
  );
  return timeline;
}

/**
 * Concurrency-controlled async job queue with in-memory local execution
 * (BullMQ drop-in ready when REDIS_URL + QUEUE_DRIVER=bullmq are supplied).
 */
export class StudioJobQueue {
  private readonly pending: QueueItem[] = [];
  private activeCount = 0;
  private readonly maxConcurrency = 2;
  private readonly cancelledJobs = new Set<string>();

  async enqueue(input: {
    userId: string;
    projectId: string;
    sceneId?: string;
    type: JobType;
    provider?: string;
    payload?: Record<string, unknown>;
  }): Promise<JobRecord> {
    const store = getStore();
    const job = await store.createJob({
      userId: input.userId,
      projectId: input.projectId,
      sceneId: input.sceneId,
      type: input.type,
      status: 'queued',
      progress: 0,
      stageLabel: 'Queued in FrameLine worker pool',
      provider: input.provider ?? getAIAdapters().mode,
      payload: input.payload ?? {},
    });

    this.pending.push({ jobId: job.id });
    setImmediate(() => {
      void this.drain();
    });

    return job;
  }

  async cancel(jobId: string): Promise<JobRecord | null> {
    this.cancelledJobs.add(jobId);
    const store = getStore();
    return store.updateJob(jobId, {
      status: 'cancelled',
      stageLabel: 'Cancelled by user',
      completedAt: new Date().toISOString(),
    });
  }

  private async drain(): Promise<void> {
    while (this.activeCount < this.maxConcurrency && this.pending.length > 0) {
      const next = this.pending.shift();
      if (!next) return;
      this.activeCount += 1;
      void this.executeJob(next.jobId).finally(() => {
        this.activeCount -= 1;
        void this.drain();
      });
    }
  }

  private isCancelled(jobId: string): boolean {
    return this.cancelledJobs.has(jobId);
  }

  private async executeJob(jobId: string): Promise<void> {
    const store = getStore();
    const job = await store.getJobById(jobId);
    if (!job || job.status === 'cancelled' || this.isCancelled(jobId)) return;

    await store.updateJob(jobId, {
      status: 'processing',
      progress: 5,
      stageLabel: 'Initializing job worker',
      startedAt: new Date().toISOString(),
    });

    try {
      switch (job.type) {
        case 'scene_video_generation':
          await this.runSingleSceneGeneration(job);
          break;
        case 'batch_scene_generation':
          await this.runBatchSceneGeneration(job);
          break;
        case 'auto_captions':
          await this.runAutoCaptions(job);
          break;
        case 'project_export':
          await this.runProjectExport(job);
          break;
        default:
          await store.updateJob(jobId, {
            status: 'completed',
            progress: 100,
            stageLabel: 'Completed',
            completedAt: new Date().toISOString(),
          });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Job execution failed';
      await store.updateJob(jobId, {
        status: 'failed',
        stageLabel: 'Failed',
        errorMessage: message,
        completedAt: new Date().toISOString(),
      });
    } finally {
      this.cancelledJobs.delete(jobId);
    }
  }

  private async generateSceneAssets(project: Project, sceneId: string, userId: string) {
    const store = getStore();
    const adapters = getAIAdapters();
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) {
      throw new Error(`Scene ${sceneId} not found in project`);
    }

    // Resolve locked @CharacterName anchors from MongoDB/Store
    const matchedCharacters = await store.findCharactersByHandles(userId, scene.characterHandles);
    const lockedCharacters = buildLockedCharacterPayloads(matchedCharacters);
    const worldSetting = scene.worldSettingId
      ? project.worldSettings.find((w) => w.id === scene.worldSettingId)
      : undefined;

    // Pick character's voiceId if mentioned, else project voiceover language default
    const defaultLang = SUPPORTED_LANGUAGES.find(
      (l) => l.code === project.scriptConfig.voiceoverLanguage
    );
    const resolvedVoiceId =
      scene.voiceId ||
      lockedCharacters[0]?.voiceId ||
      defaultLang?.accents[0]?.voiceId ||
      'fl_en_us_alex';

    const videoResult = await adapters.video.generateSceneClip({
      projectId: project.id,
      scene,
      aspectRatio: project.aspectRatio,
      fps: project.fps,
      lockedCharacters,
      worldSetting,
    });

    const ttsResult = await adapters.tts.synthesizeVoiceover({
      projectId: project.id,
      scene,
      language: project.scriptConfig.voiceoverLanguage,
      accent: project.scriptConfig.voiceoverAccent,
      voiceId: resolvedVoiceId,
    });

    // Persist generated assets in Media Library
    await store.createMediaAsset(userId, {
      projectId: project.id,
      type: 'video',
      name: `${scene.title}.mp4`,
      url: videoResult.videoUrl,
      thumbnailUrl: videoResult.thumbnailUrl,
      mimeType: 'video/mp4',
      sizeBytes: 0,
      durationSec: videoResult.durationSec,
      width: videoResult.width,
      height: videoResult.height,
      source: 'ai_generated',
      tags: ['scene', ...scene.characterHandles],
    });

    await store.createMediaAsset(userId, {
      projectId: project.id,
      type: 'audio',
      name: `${scene.title} (${project.scriptConfig.voiceoverLanguage}).wav`,
      url: ttsResult.audioUrl,
      mimeType: 'audio/wav',
      sizeBytes: 0,
      durationSec: ttsResult.durationSec,
      waveformPeaks: ttsResult.waveformPeaks,
      source: 'ai_generated',
      tags: ['voiceover', project.scriptConfig.voiceoverLanguage],
    });

    return { videoResult, ttsResult, resolvedVoiceId, lockedCharacters };
  }

  private async runSingleSceneGeneration(job: JobRecord): Promise<void> {
    const store = getStore();
    const project = await store.getProjectByIdInternal(job.projectId);
    if (!project || !job.sceneId) {
      throw new Error('Project or sceneId missing for generation job');
    }

    await store.updateJob(job.id, {
      progress: 25,
      stageLabel: 'Locking @Character visual seeds & generating video clip',
    });

    const { videoResult, ttsResult, resolvedVoiceId, lockedCharacters } =
      await this.generateSceneAssets(project, job.sceneId, job.userId);

    if (this.isCancelled(job.id)) return;

    await store.updateJob(job.id, {
      progress: 80,
      stageLabel: 'Syncing scene clip & voiceover to timeline',
    });

    const latestProject = (await store.getProjectByIdInternal(job.projectId)) ?? project;
    const updatedScenes = latestProject.scenes.map((s) =>
      s.id === job.sceneId
        ? {
            ...s,
            status: 'ready' as const,
            voiceId: resolvedVoiceId,
            characterIds: lockedCharacters.map((c) => c.id),
            generatedVideoUrl: videoResult.videoUrl,
            generatedAudioUrl: ttsResult.audioUrl,
            thumbnailUrl: videoResult.thumbnailUrl,
            generationJobId: job.id,
            errorMessage: undefined,
          }
        : s
    );

    const nextTimeline = syncScenesIntoTimeline({ ...latestProject, scenes: updatedScenes });

    // Attach waveform peaks to the voiceover clip
    const voiceTrack = nextTimeline.tracks.find((t) => t.type === 'voiceover');
    const voiceClip = voiceTrack?.clips.find((c) => c.sceneId === job.sceneId);
    if (voiceClip && voiceClip.audio) {
      voiceClip.audio.waveformPeaks = ttsResult.waveformPeaks;
    }

    const updatedProject = await store.updateProjectInternal(latestProject.id, {
      status: 'editing',
      scenes: updatedScenes,
      timeline: nextTimeline,
      thumbnailUrl: latestProject.thumbnailUrl ?? videoResult.thumbnailUrl,
    });
    if (updatedProject) syncEventBus.emitProjectUpdated(updatedProject);

    const completedJob = await store.updateJob(job.id, {
      status: 'completed',
      progress: 100,
      stageLabel: 'Scene video & voiceover ready',
      completedAt: new Date().toISOString(),
      result: {
        outputUrl: videoResult.videoUrl,
        thumbnailUrl: videoResult.thumbnailUrl,
        durationSec: videoResult.durationSec,
        metadata: {
          audioUrl: ttsResult.audioUrl,
          compiledPrompt: videoResult.compiledPrompt,
          characterSeeds: videoResult.characterSeeds,
          provider: videoResult.provider,
        },
      },
    });
    if (completedJob) syncEventBus.emitJobUpdated(completedJob);
  }

  private async runBatchSceneGeneration(job: JobRecord): Promise<void> {
    const store = getStore();
    const project = await store.getProjectByIdInternal(job.projectId);
    if (!project) throw new Error('Project not found');

    const total = project.scenes.length;
    if (total === 0) {
      await store.updateJob(job.id, {
        status: 'completed',
        progress: 100,
        stageLabel: 'No scenes to generate',
        completedAt: new Date().toISOString(),
      });
      return;
    }

    await store.updateProjectInternal(project.id, { status: 'generating' });

    let workingScenes = [...project.scenes];
    let firstThumb = project.thumbnailUrl;
    const BATCH_CONCURRENCY = 4;

    for (let start = 0; start < workingScenes.length; start += BATCH_CONCURRENCY) {
      if (this.isCancelled(job.id)) return;
      const slice = workingScenes.slice(start, start + BATCH_CONCURRENCY);
      const progress = Math.min(92, Math.round(((start + slice.length) / total) * 88) + 5);

      await store.updateJob(job.id, {
        progress,
        stageLabel: `Generating scenes ${start + 1}–${Math.min(
          total,
          start + slice.length
        )} of ${total}`,
      });

      const results = await Promise.all(
        slice.map(async (scene) => {
          const generated = await this.generateSceneAssets(
            { ...project, scenes: workingScenes },
            scene.id,
            job.userId
          );
          return { sceneId: scene.id, ...generated };
        })
      );

      for (const res of results) {
        if (!firstThumb) firstThumb = res.videoResult.thumbnailUrl;
        workingScenes = workingScenes.map((s) =>
          s.id === res.sceneId
            ? {
                ...s,
                status: 'ready' as const,
                voiceId: res.resolvedVoiceId,
                characterIds: res.lockedCharacters.map((c) => c.id),
                generatedVideoUrl: res.videoResult.videoUrl,
                generatedAudioUrl: res.ttsResult.audioUrl,
                thumbnailUrl: res.videoResult.thumbnailUrl,
                generationJobId: job.id,
                errorMessage: undefined,
              }
            : s
        );
      }
    }

    const latestProject = (await store.getProjectByIdInternal(project.id)) ?? project;
    const nextTimeline = syncScenesIntoTimeline({ ...latestProject, scenes: workingScenes });

    const updatedBatchProject = await store.updateProjectInternal(project.id, {
      status: 'editing',
      scenes: workingScenes,
      timeline: nextTimeline,
      thumbnailUrl: firstThumb,
    });
    if (updatedBatchProject) syncEventBus.emitProjectUpdated(updatedBatchProject);

    const completedBatch = await store.updateJob(job.id, {
      status: 'completed',
      progress: 100,
      stageLabel: `Generated all ${total} scenes & synced timeline`,
      completedAt: new Date().toISOString(),
      result: {
        thumbnailUrl: firstThumb,
        durationSec: nextTimeline.durationSec,
        metadata: { sceneCount: total },
      },
    });
    if (completedBatch) syncEventBus.emitJobUpdated(completedBatch);
  }

  private async runAutoCaptions(job: JobRecord): Promise<void> {
    const store = getStore();
    const adapters = getAIAdapters();
    const project = await store.getProjectByIdInternal(job.projectId);
    if (!project) throw new Error('Project not found');

    const payloadObj = job.payload ?? {};
    const subtitleLanguage =
      (payloadObj.subtitleLanguage as LanguageCode | undefined) ??
      project.scriptConfig.subtitleLanguage;
    const bilingual =
      typeof payloadObj.bilingual === 'boolean'
        ? payloadObj.bilingual
        : project.scriptConfig.bilingualSubtitles;

    await store.updateJob(job.id, {
      progress: 25,
      stageLabel: `Generating word-level auto-captions (${subtitleLanguage})`,
    });

    const sortedScenes = [...project.scenes].sort((a, b) => a.order - b.order);
    const fittedDurations = computeFitSceneDurations(sortedScenes);
    const transcript: TranscriptSegment[] = [];
    const captionClips: TimelineClip[] = [];

    const timeline = structuredClone(project.timeline);
    const textTrack = timeline.tracks.find((t) => t.type === 'text_caption');
    const stylePreset = CAPTION_STYLE_PRESETS.karaoke_highlight;

    let cursorSec = 0;

    for (let i = 0; i < sortedScenes.length; i += 1) {
      const scene = sortedScenes[i]!;
      const remainingBudget = MAX_VIDEO_DURATION_SEC - cursorSec;
      if (remainingBudget < 0.25) break;
      const durationSec = Math.min(remainingBudget, fittedDurations[i] ?? 5);
      const startSec = Math.round(cursorSec * 100) / 100;
      const endSec = Math.round((cursorSec + durationSec) * 100) / 100;

      const translatedText = await adapters.llm.translateText({
        text: scene.narrationText,
        sourceLanguage: project.scriptConfig.scriptLanguage,
        targetLanguage: subtitleLanguage,
      });

      const tokens = scene.narrationText.trim().split(/\s+/).filter(Boolean);
      const wordSlot = tokens.length > 0 ? durationSec / tokens.length : durationSec;

      transcript.push({
        id: `tr_${scene.id}`,
        sceneId: scene.id,
        speakerName: scene.characterHandles[0] ? `@${scene.characterHandles[0]}` : 'Narrator',
        characterHandle: scene.characterHandles[0],
        text: scene.narrationText,
        translatedText,
        startSec,
        endSec,
        words: tokens.map((word, wIdx) => ({
          word,
          startSec: Math.round((startSec + wIdx * wordSlot) * 100) / 100,
          endSec: Math.round((startSec + (wIdx + 1) * wordSlot) * 100) / 100,
          confidence: 0.98,
          isFiller: /^(um+|uh+|erm+)$/i.test(word.replace(/[^a-z]/gi, '')),
          deleted: false,
        })),
      });

      if (textTrack) {
        captionClips.push({
          id: `cap_${scene.id}`,
          trackId: textTrack.id,
          kind: 'caption',
          name: `Caption ${i + 1}`,
          sceneId: scene.id,
          startTimeSec: startSec,
          durationSec,
          sourceInSec: 0,
          sourceOutSec: durationSec,
          speed: 1,
          transform: {
            ...createDefaultTransform(10),
            x: 0.5,
            y: 0.84,
            width: 0.82,
            height: 0.14,
          },
          keyframes: [],
          blendMode: 'normal',
          text: {
            content: translatedText,
            translatedContent: bilingual ? scene.narrationText : undefined,
            fontFamily: stylePreset.fontFamily,
            fontSize: stylePreset.fontSize,
            fontWeight: stylePreset.fontWeight,
            color: stylePreset.color,
            backgroundColor: stylePreset.backgroundColor,
            highlightColor: stylePreset.highlightColor,
            borderRadius: stylePreset.borderRadius,
            align: 'center',
            lineHeight: 1.3,
            letterSpacing: 0,
            captionStyle: 'karaoke_highlight',
            animationIn: 'fade',
            animationOut: 'fade',
            animationDurationSec: 0.2,
          },
        });
      }

      cursorSec += durationSec;
    }

    if (textTrack) {
      const nonAutoCaptions = textTrack.clips.filter((c) => c.kind !== 'caption');
      textTrack.clips = [...captionClips, ...nonAutoCaptions];
    }

    timeline.durationSec = Math.min(
      MAX_VIDEO_DURATION_SEC,
      calculateTimelineDuration(timeline.tracks)
    );

    const updatedCaptionProject = await store.updateProjectInternal(project.id, {
      transcript,
      timeline,
      scriptConfig: {
        ...project.scriptConfig,
        subtitleLanguage,
        bilingualSubtitles: bilingual,
      },
    });
    if (updatedCaptionProject) syncEventBus.emitProjectUpdated(updatedCaptionProject);

    const completedCaptions = await store.updateJob(job.id, {
      status: 'completed',
      progress: 100,
      stageLabel: `Generated ${captionClips.length} timed captions`,
      completedAt: new Date().toISOString(),
      result: {
        durationSec: timeline.durationSec,
        metadata: {
          captionCount: captionClips.length,
          subtitleLanguage,
          bilingual,
        },
      },
    });
    if (completedCaptions) syncEventBus.emitJobUpdated(completedCaptions);
  }

  private async runProjectExport(job: JobRecord): Promise<void> {
    const store = getStore();
    const project = await store.getProjectByIdInternal(job.projectId);
    if (!project) throw new Error('Project not found');

    const mergedConfig: ExportConfig = {
      ...project.exportConfig,
      ...((job.payload ?? {}) as Partial<ExportConfig>),
    };

    await store.updateProjectInternal(project.id, {
      status: 'rendering',
      exportConfig: mergedConfig,
    });

    const renderResult = await renderProjectWithFfmpeg({
      project,
      jobId: job.id,
      exportConfig: mergedConfig,
      onProgress: async (progress, stageLabel) => {
        const updated = await store.updateJob(job.id, { progress, stageLabel });
        if (updated) syncEventBus.emitJobUpdated(updated);
      },
    });

    const exportedProject = await store.updateProjectInternal(project.id, {
      status: 'exported',
    });
    if (exportedProject) syncEventBus.emitProjectUpdated(exportedProject);

    const completedExport = await store.updateJob(job.id, {
      status: 'completed',
      progress: 100,
      stageLabel: 'Cloud render complete',
      completedAt: new Date().toISOString(),
      result: {
        outputUrl: renderResult.outputUrl,
        subtitleUrl: renderResult.subtitleUrl,
        durationSec: renderResult.durationSec,
        fileSizeBytes: renderResult.fileSizeBytes,
        metadata: {
          width: renderResult.width,
          height: renderResult.height,
          codec: renderResult.codec,
          format: renderResult.format,
          chapterCount: renderResult.chapterCount,
        },
      },
    });
    if (completedExport) syncEventBus.emitJobUpdated(completedExport);
  }
}

export const jobQueue = new StudioJobQueue();

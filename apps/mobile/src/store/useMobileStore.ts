import type {
  AspectRatio,
  AuthProvider,
  BlendMode,
  Character,
  ExportConfig,
  JobRecord,
  LanguageCode,
  Project,
  ProjectSummary,
  Scene,
  ThemeMode,
  TimelineClip,
  TimelineState,
  User,
} from '@frameline/shared';
import {
  CAPTION_STYLE_PRESETS,
  FrameLineApiError,
  PROJECT_TEMPLATES,
  calculateTimelineDuration,
  createDefaultTransform,
} from '@frameline/shared';
import { create } from 'zustand';
import { mobileApiClient, setMobileToken } from '../lib/api';

const MAX_UNDO_HISTORY = 30;
const activePollTimers = new Map<string, ReturnType<typeof setTimeout>>();

interface MobileStudioState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;

  // Auth & Guided Tour
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  oauthSetupPrompt: { provider: string; callbackUrl: string } | null;
  clearOauthSetupPrompt: () => void;
  handleOAuthRedirectUrl: (url: string) => Promise<void>;
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  completeGuide: () => Promise<void>;
  hydrateSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    name?: string;
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
    country?: string;
    birthMonth?: number;
    birthYear?: number;
    phoneNumber?: string;
    emailChallengeId?: string;
    emailCode?: string;
  }) => Promise<void>;
  requestPhoneOtp: (phoneNumber: string) => Promise<{
    challengeId: string;
    phoneNumber: string;
    devOtp?: string;
  } | null>;
  verifyPhoneOtp: (input: {
    phoneNumber: string;
    challengeId: string;
    otp: string;
    name?: string;
  }) => Promise<void>;
  oauthLogin: (input: {
    provider: Exclude<AuthProvider, 'email' | 'phone'>;
    email?: string;
    phoneNumber?: string;
    telegramUsername?: string;
    name: string;
  }) => Promise<void>;
  logout: () => Promise<void>;

  // Library
  projects: ProjectSummary[];
  characters: Character[];
  loadingLibrary: boolean;
  loadLibrary: () => Promise<void>;

  // Active Project + Undo/Redo
  activeProject: Project | null;
  undoStack: TimelineState[];
  redoStack: TimelineState[];
  dirtySync: boolean;
  savingProject: boolean;
  syncConflictVersion: number | null;
  projectJobs: JobRecord[];
  statusMessage: string | null;
  setStatusMessage: (msg: string | null) => void;

  openProject: (projectId: string) => Promise<void>;
  reloadActiveProject: () => Promise<void>;
  forceOverwriteCloud: () => Promise<void>;
  checkRemoteSync: () => Promise<void>;
  loadProjectJobs: () => Promise<void>;
  createProject: (input: {
    title: string;
    aspectRatio?: AspectRatio;
    templateId?: string;
    scriptLanguage?: LanguageCode;
    voiceoverLanguage?: LanguageCode;
    subtitleLanguage?: LanguageCode;
  }) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  saveActiveProject: () => Promise<void>;

  // Characters
  createCharacter: (input: {
    name: string;
    handle?: string;
    descriptionPrompt: string;
    wardrobePrompt?: string;
    voiceId: string;
    voiceLanguage: LanguageCode;
  }) => Promise<Character>;
  deleteCharacter: (characterId: string) => Promise<void>;

  // Script & AI Jobs
  runScriptBreakdown: (input: {
    rawScript: string;
    scriptLanguage: LanguageCode;
    voiceoverLanguage: LanguageCode;
    subtitleLanguage: LanguageCode;
    autoRemoveFillers?: boolean;
    bilingualSubtitles?: boolean;
  }) => Promise<void>;
  updateSceneLocal: (sceneId: string, patch: Partial<Scene>) => void;
  generateAllScenes: () => Promise<JobRecord | null>;
  generateAutoCaptions: (options?: {
    subtitleLanguage?: LanguageCode;
    bilingual?: boolean;
  }) => Promise<JobRecord | null>;
  magicResize: (targetAspectRatio: AspectRatio) => Promise<void>;

  // Playback & Editor
  playheadSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  activeJobs: Record<string, JobRecord>;

  setPlayheadSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;
  selectClip: (clipId: string | null) => void;
  trackAndPollJob: (job: JobRecord) => void;
  startExport: (config: Partial<ExportConfig>) => Promise<JobRecord | null>;

  // Timeline & Touch Overlay Mutators
  commitTimelineMutation: (mutator: (draft: TimelineState) => void) => void;
  undo: () => void;
  redo: () => void;
  splitClipAtPlayhead: (clipId?: string) => void;
  rippleDeleteClip: (clipId: string) => void;
  updateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip, recordUndo?: boolean) => void;
  addTextOverlay: (content?: string) => void;
  addBeatMarkerAtPlayhead: () => void;
  setClipBlendMode: (clipId: string, blendMode: BlendMode) => void;
}

export const useMobileStore = create<MobileStudioState>((set, get) => ({
  theme: 'dark',
  setTheme: (theme) => set({ theme }),

  user: null,
  authLoading: true,
  authError: null,
  oauthSetupPrompt: null,
  clearOauthSetupPrompt: () => set({ oauthSetupPrompt: null }),
  handleOAuthRedirectUrl: async (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      const authToken = parsed.searchParams.get('authToken');
      const authError = parsed.searchParams.get('authError');
      const oauthSetup = parsed.searchParams.get('oauthSetup');
      const oauthCallback = parsed.searchParams.get('oauthCallback');

      if (authError) {
        set({ authError });
        return;
      }
      if (oauthSetup && oauthCallback) {
        set({ oauthSetupPrompt: { provider: oauthSetup, callbackUrl: oauthCallback } });
        return;
      }
      if (authToken) {
        await setMobileToken(authToken);
        await get().hydrateSession();
      }
    } catch {
      // Ignore unrelated deep links
    }
  },
  guideOpen: false,
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  completeGuide: async () => {
    set({ guideOpen: false });
    const currentUser = get().user;
    if (currentUser && !currentUser.preferences.hasCompletedGuide) {
      try {
        const updated = await mobileApiClient.updatePreferences({ hasCompletedGuide: true });
        set({ user: updated });
      } catch {
        // Non-blocking
      }
    }
  },

  hydrateSession: async () => {
    set({ authLoading: true, authError: null });
    const existingToken = await import('../lib/api').then((m) => m.getMobileToken());
    if (!existingToken) {
      set({ user: null, authLoading: false });
      return;
    }
    try {
      const user = await mobileApiClient.getMe();
      set({
        user,
        authLoading: false,
        theme: user.preferences?.theme ?? 'dark',
        guideOpen: !user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch {
      await setMobileToken(null);
      set({ user: null, authLoading: false });
    }
  },

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await mobileApiClient.login({ email, password });
      await setMobileToken(session.token);
      set({
        user: session.user,
        authLoading: false,
        guideOpen: !session.user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Unable to sign in',
      });
    }
  },

  register: async (input) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await mobileApiClient.register(input);
      await setMobileToken(session.token);
      set({
        user: session.user,
        authLoading: false,
        guideOpen: !session.user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Registration failed',
      });
    }
  },

  requestPhoneOtp: async (phoneNumber) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await mobileApiClient.requestPhoneOtp({ phoneNumber });
      set({ authLoading: false });
      return res;
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Could not send OTP code',
      });
      return null;
    }
  },

  verifyPhoneOtp: async (input) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await mobileApiClient.verifyPhoneOtp(input);
      await setMobileToken(session.token);
      set({
        user: session.user,
        authLoading: false,
        guideOpen: !session.user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'OTP verification failed',
      });
    }
  },

  oauthLogin: async (input) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await mobileApiClient.oauthLogin(input);
      await setMobileToken(session.token);
      set({
        user: session.user,
        authLoading: false,
        guideOpen: !session.user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Sign-in failed',
      });
    }
  },

  logout: async () => {
    await setMobileToken(null);
    activePollTimers.forEach((t) => clearTimeout(t));
    activePollTimers.clear();
    set({
      user: null,
      activeProject: null,
      projects: [],
      characters: [],
    });
  },

  projects: [],
  characters: [],
  loadingLibrary: false,

  loadLibrary: async () => {
    set({ loadingLibrary: true });
    try {
      const [projects, characters] = await Promise.all([
        mobileApiClient.listProjects(),
        mobileApiClient.listCharacters(),
      ]);
      set({ projects, characters, loadingLibrary: false });
    } catch (err) {
      set({
        loadingLibrary: false,
        statusMessage: err instanceof Error ? err.message : 'Failed to load workspace',
      });
    }
  },

  activeProject: null,
  undoStack: [],
  redoStack: [],
  dirtySync: false,
  savingProject: false,
  syncConflictVersion: null,
  projectJobs: [],
  statusMessage: null,
  setStatusMessage: (statusMessage) => set({ statusMessage }),

  openProject: async (projectId) => {
    const [project, projectJobs] = await Promise.all([
      mobileApiClient.getProject(projectId),
      mobileApiClient.listProjectJobs(projectId),
    ]);
    set({
      activeProject: project,
      projectJobs,
      undoStack: [],
      redoStack: [],
      dirtySync: false,
      syncConflictVersion: null,
      playheadSec: 0,
      isPlaying: false,
      selectedClipId: null,
    });
  },

  reloadActiveProject: async () => {
    const current = get().activeProject;
    if (!current) return;
    const [refreshed, projectJobs] = await Promise.all([
      mobileApiClient.getProject(current.id),
      mobileApiClient.listProjectJobs(current.id),
    ]);
    set({
      activeProject: refreshed,
      projectJobs,
      dirtySync: false,
      syncConflictVersion: null,
      statusMessage: `Synced v${refreshed.syncVersion} from ${refreshed.lastEditedByDevice ?? 'cloud'}`,
    });
  },

  forceOverwriteCloud: async () => {
    const current = get().activeProject;
    if (!current) return;
    set({ savingProject: true });
    try {
      const updated = await mobileApiClient.updateProject(current.id, {
        title: current.title,
        aspectRatio: current.aspectRatio,
        fps: current.fps,
        resolution: current.resolution,
        scriptConfig: current.scriptConfig,
        scenes: current.scenes,
        chapters: current.chapters,
        transcript: current.transcript,
        timeline: current.timeline,
        exportConfig: current.exportConfig,
        device: 'mobile',
      });
      set({
        activeProject: updated,
        dirtySync: false,
        savingProject: false,
        syncConflictVersion: null,
        statusMessage: `Cloud overwritten (v${updated.syncVersion})`,
      });
    } catch (err) {
      set({
        savingProject: false,
        statusMessage: err instanceof Error ? err.message : 'Force sync failed',
      });
    }
  },

  checkRemoteSync: async () => {
    const current = get().activeProject;
    if (!current || get().savingProject) return;
    try {
      const remote = await mobileApiClient.getSyncStatus(current.id);
      if (remote.syncVersion > current.syncVersion) {
        if (!get().dirtySync) {
          await get().reloadActiveProject();
        } else {
          set({
            syncConflictVersion: remote.syncVersion,
            statusMessage: `Newer v${remote.syncVersion} saved on ${remote.lastEditedByDevice}`,
          });
        }
      }
    } catch {
      // Ignore transient network poll failures on mobile
    }
  },

  loadProjectJobs: async () => {
    const current = get().activeProject;
    if (!current) return;
    try {
      const projectJobs = await mobileApiClient.listProjectJobs(current.id);
      set({ projectJobs });
    } catch {
      // Ignore background errors
    }
  },

  createProject: async (input) => {
    const tpl = input.templateId
      ? PROJECT_TEMPLATES.find((t) => t.id === input.templateId)
      : undefined;
    const project = await mobileApiClient.createProject({
      ...input,
      aspectRatio: input.aspectRatio ?? tpl?.aspectRatio ?? '9:16',
      fps: tpl?.fps ?? 30,
    });
    const projects = await mobileApiClient.listProjects();
    set({
      projects,
      activeProject: project,
      undoStack: [],
      redoStack: [],
      dirtySync: false,
      statusMessage: `Created "${project.title}"`,
    });
    return project;
  },

  deleteProject: async (projectId) => {
    await mobileApiClient.deleteProject(projectId);
    const projects = await mobileApiClient.listProjects();
    set((state) => ({
      projects,
      activeProject: state.activeProject?.id === projectId ? null : state.activeProject,
    }));
  },

  saveActiveProject: async () => {
    const current = get().activeProject;
    if (!current || get().savingProject) return;
    set({ savingProject: true });
    try {
      const updated = await mobileApiClient.updateProject(current.id, {
        title: current.title,
        aspectRatio: current.aspectRatio,
        fps: current.fps,
        resolution: current.resolution,
        scriptConfig: current.scriptConfig,
        scenes: current.scenes,
        chapters: current.chapters,
        transcript: current.transcript,
        timeline: current.timeline,
        exportConfig: current.exportConfig,
        device: 'mobile',
        expectedSyncVersion: current.syncVersion,
      });
      const projects = await mobileApiClient.listProjects();
      set({
        activeProject: updated,
        projects,
        dirtySync: false,
        savingProject: false,
        syncConflictVersion: null,
        statusMessage: `Synced to Cloud (v${updated.syncVersion})`,
      });
    } catch (err) {
      const conflictVer =
        err instanceof FrameLineApiError &&
        err.status === 409 &&
        typeof err.details?.serverSyncVersion === 'number'
          ? err.details.serverSyncVersion
          : null;
      set({
        savingProject: false,
        syncConflictVersion: conflictVer,
        statusMessage: err instanceof Error ? err.message : 'Sync conflict — reload project',
      });
    }
  },

  createCharacter: async (input) => {
    const created = await mobileApiClient.createCharacter(input);
    set((state) => ({
      characters: [created, ...state.characters],
      statusMessage: `Saved @${created.handle}`,
    }));
    return created;
  },

  deleteCharacter: async (characterId) => {
    await mobileApiClient.deleteCharacter(characterId);
    set((state) => ({
      characters: state.characters.filter((c) => c.id !== characterId),
    }));
  },

  runScriptBreakdown: async (input) => {
    const current = get().activeProject;
    if (!current) return;
    const res = await mobileApiClient.breakdownScript(current.id, input);
    set({
      activeProject: res.project,
      dirtySync: false,
      statusMessage: `Split into ${res.scenes.length} timed visual beats`,
    });
  },

  updateSceneLocal: (sceneId, patch) => {
    set((state) => {
      if (!state.activeProject) return state;
      return {
        dirtySync: true,
        activeProject: {
          ...state.activeProject,
          scenes: state.activeProject.scenes.map((s) =>
            s.id === sceneId ? { ...s, ...patch } : s
          ),
        },
      };
    });
  },

  generateAllScenes: async () => {
    const current = get().activeProject;
    if (!current) return null;
    if (get().dirtySync) await get().saveActiveProject();
    const job = await mobileApiClient.generateAllScenes(current.id);
    get().trackAndPollJob(job);
    return job;
  },

  generateAutoCaptions: async (options) => {
    const current = get().activeProject;
    if (!current) return null;
    const job = await mobileApiClient.generateAutoCaptions(current.id, options);
    get().trackAndPollJob(job);
    return job;
  },

  magicResize: async (targetAspectRatio) => {
    const current = get().activeProject;
    if (!current) return;
    if (get().dirtySync) await get().saveActiveProject();
    const resized = await mobileApiClient.magicResize(current.id, targetAspectRatio);
    set({
      activeProject: resized,
      statusMessage: `Magic Resized to ${targetAspectRatio}`,
    });
  },

  playheadSec: 0,
  isPlaying: false,
  selectedClipId: null,
  activeJobs: {},

  setPlayheadSec: (sec) => {
    const duration = get().activeProject?.timeline.durationSec ?? 0;
    const clamped = Math.max(0, duration > 0 ? Math.min(duration, sec) : sec);
    set({ playheadSec: clamped });
  },

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  selectClip: (selectedClipId) => set({ selectedClipId }),

  trackAndPollJob: (initialJob) => {
    set((state) => ({
      activeJobs: { ...state.activeJobs, [initialJob.id]: initialJob },
    }));

    const poll = async () => {
      try {
        const latest = await mobileApiClient.getJob(initialJob.id);
        set((state) => ({
          activeJobs: { ...state.activeJobs, [latest.id]: latest },
        }));

        if (latest.status === 'completed') {
          activePollTimers.delete(initialJob.id);
          const current = get().activeProject;
          if (current && current.id === latest.projectId) {
            const refreshed = await mobileApiClient.getProject(current.id);
            set({ activeProject: refreshed, statusMessage: latest.stageLabel });
          }
          return;
        }

        if (latest.status === 'failed' || latest.status === 'cancelled') {
          activePollTimers.delete(initialJob.id);
          set({ statusMessage: latest.errorMessage || latest.stageLabel });
          return;
        }

        const timerId = setTimeout(() => {
          void poll();
        }, 700);
        activePollTimers.set(initialJob.id, timerId);
      } catch {
        activePollTimers.delete(initialJob.id);
      }
    };

    const timerId = setTimeout(() => {
      void poll();
    }, 450);
    activePollTimers.set(initialJob.id, timerId);
  },

  startExport: async (config) => {
    const current = get().activeProject;
    if (!current) return null;
    if (get().dirtySync) await get().saveActiveProject();
    const job = await mobileApiClient.startExport(current.id, config);
    get().trackAndPollJob(job);
    return job;
  },

  commitTimelineMutation: (mutator) => {
    const current = get().activeProject;
    if (!current) return;
    const prevSnapshot = structuredClone(current.timeline);
    const nextTimeline = structuredClone(current.timeline);
    mutator(nextTimeline);
    nextTimeline.durationSec = calculateTimelineDuration(nextTimeline.tracks);

    set((state) => ({
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_HISTORY - 1)), prevSnapshot],
      redoStack: [],
      dirtySync: true,
      activeProject: state.activeProject
        ? { ...state.activeProject, timeline: nextTimeline }
        : null,
    }));
  },

  undo: () => {
    const { undoStack, activeProject } = get();
    if (!activeProject || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1]!;
    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [...state.redoStack, structuredClone(activeProject.timeline)],
      dirtySync: true,
      activeProject: { ...activeProject, timeline: previous },
    }));
  },

  redo: () => {
    const { redoStack, activeProject } = get();
    if (!activeProject || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [...state.undoStack, structuredClone(activeProject.timeline)],
      dirtySync: true,
      activeProject: { ...activeProject, timeline: next },
    }));
  },

  splitClipAtPlayhead: (clipIdOverride) => {
    const { activeProject, selectedClipId, playheadSec } = get();
    if (!activeProject) return;
    const targetId = clipIdOverride ?? selectedClipId;

    get().commitTimelineMutation((tl) => {
      for (const track of tl.tracks) {
        if (track.locked) continue;
        const idx = track.clips.findIndex((c) => {
          if (targetId && c.id !== targetId) return false;
          return (
            playheadSec > c.startTimeSec + 0.1 &&
            playheadSec < c.startTimeSec + c.durationSec - 0.1
          );
        });
        if (idx === -1) continue;
        const orig = track.clips[idx]!;
        const leftDuration = Math.round((playheadSec - orig.startTimeSec) * 100) / 100;
        const rightDuration = Math.round((orig.durationSec - leftDuration) * 100) / 100;
        const sourceSplit = orig.sourceInSec + leftDuration * orig.speed;

        const leftClip: TimelineClip = {
          ...orig,
          durationSec: leftDuration,
          sourceOutSec: sourceSplit,
        };
        const rightClip: TimelineClip = {
          ...structuredClone(orig),
          id: `${orig.id}_s_${Date.now().toString(36)}`,
          startTimeSec: playheadSec,
          durationSec: rightDuration,
          sourceInSec: sourceSplit,
        };

        track.clips.splice(idx, 1, leftClip, rightClip);
        set({ selectedClipId: rightClip.id });
        break;
      }
    });
  },

  rippleDeleteClip: (clipId) => {
    get().commitTimelineMutation((tl) => {
      for (const track of tl.tracks) {
        if (track.locked) continue;
        const idx = track.clips.findIndex((c) => c.id === clipId);
        if (idx === -1) continue;
        const removed = track.clips[idx]!;
        track.clips.splice(idx, 1);

        if (tl.rippleEditEnabled) {
          for (const clip of track.clips) {
            if (clip.startTimeSec > removed.startTimeSec) {
              clip.startTimeSec = Math.max(
                0,
                Math.round((clip.startTimeSec - removed.durationSec) * 100) / 100
              );
            }
          }
        }
        break;
      }
    });
    if (get().selectedClipId === clipId) {
      set({ selectedClipId: null });
    }
  },

  updateClip: (clipId, updater, recordUndo = true) => {
    const apply = (tl: TimelineState) => {
      for (const track of tl.tracks) {
        const idx = track.clips.findIndex((c) => c.id === clipId);
        if (idx !== -1) {
          track.clips[idx] = updater(track.clips[idx]!);
          break;
        }
      }
    };

    if (recordUndo) {
      get().commitTimelineMutation(apply);
    } else {
      set((state) => {
        if (!state.activeProject) return state;
        const nextTimeline = structuredClone(state.activeProject.timeline);
        apply(nextTimeline);
        nextTimeline.durationSec = calculateTimelineDuration(nextTimeline.tracks);
        return {
          dirtySync: true,
          activeProject: { ...state.activeProject, timeline: nextTimeline },
        };
      });
    }
  },

  addTextOverlay: (content = 'FrameLine Mobile Title') => {
    const { playheadSec } = get();
    const preset = CAPTION_STYLE_PRESETS.minimal_studio;
    const newId = `mtxt_${Date.now().toString(36)}`;

    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.type === 'text_caption') ?? tl.tracks[0];
      if (!track) return;
      track.clips.push({
        id: newId,
        trackId: track.id,
        kind: 'text',
        name: 'Title Overlay',
        startTimeSec: Math.round(playheadSec * 100) / 100,
        durationSec: 4,
        sourceInSec: 0,
        sourceOutSec: 4,
        speed: 1,
        transform: {
          ...createDefaultTransform(12),
          x: 0.5,
          y: 0.28,
          width: 0.72,
          height: 0.14,
        },
        keyframes: [],
        blendMode: 'normal',
        text: {
          content,
          fontFamily: preset.fontFamily,
          fontSize: 38,
          fontWeight: 700,
          color: '#F4F4F5',
          backgroundColor: 'rgba(27, 27, 31, 0.85)',
          borderRadius: 8,
          align: 'center',
          lineHeight: 1.25,
          letterSpacing: 0,
          captionStyle: 'minimal_studio',
          animationIn: 'slide_up',
          animationOut: 'fade',
          animationDurationSec: 0.25,
        },
      });
    });

    set({ selectedClipId: newId });
  },

  addBeatMarkerAtPlayhead: () => {
    const { playheadSec } = get();
    get().commitTimelineMutation((tl) => {
      tl.markers.push({
        id: `mbeat_${Date.now().toString(36)}`,
        timeSec: Math.round(playheadSec * 100) / 100,
        label: 'Beat',
        type: 'beat',
        color: '#D97706',
      });
    });
  },

  setClipBlendMode: (clipId, blendMode) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      blendMode,
    }));
  },
}));

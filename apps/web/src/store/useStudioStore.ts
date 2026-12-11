import type {
  AspectRatio,
  AuthProvider,
  BlendMode,
  BrandKit,
  Character,
  ClipKind,
  DrawStroke,
  ExportConfig,
  JobRecord,
  Keyframe,
  LanguageCode,
  MediaAsset,
  Project,
  ProjectSummary,
  Scene,
  ShapeType,
  ThemeMode,
  TimelineClip,
  TimelineState,
  TrackType,
  TransitionType,
  User,
} from '@frameline/shared';
import {
  CAPTION_STYLE_PRESETS,
  PROJECT_TEMPLATES,
  calculateTimelineDuration,
  createDefaultTransform,
} from '@frameline/shared';
import { create } from 'zustand';
import { API_BASE_URL, apiClient, getStoredToken, setStoredToken } from '../lib/api';
import { FrameLineApiError } from '@frameline/shared';

export type WorkspaceTab = 'dashboard' | 'script' | 'characters' | 'editor';
export type CanvasTool =
  | 'select'
  | 'crop'
  | 'mask'
  | 'brush'
  | 'eraser'
  | 'eyedropper'
  | 'text'
  | 'shape'
  | 'hand';

export interface StudioNotification {
  id: string;
  tone: 'info' | 'success' | 'error';
  message: string;
}

const MAX_UNDO_HISTORY = 40;

interface StudioStore {
  // Theme & Navigation
  theme: ThemeMode;
  activeTab: WorkspaceTab;
  setTheme: (theme: ThemeMode) => void;
  setActiveTab: (tab: WorkspaceTab) => void;

  // Auth & Guided Tour
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  oauthSetupPrompt: { provider: string; callbackUrl: string } | null;
  clearOauthSetupPrompt: () => void;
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
  logout: () => void;

  // Library Data
  projects: ProjectSummary[];
  characters: Character[];
  brandKits: BrandKit[];
  mediaAssets: MediaAsset[];
  loadingLibrary: boolean;
  loadLibrary: () => Promise<void>;

  // Active Project & Undo/Redo Timeline History
  activeProject: Project | null;
  undoStack: TimelineState[];
  redoStack: TimelineState[];
  historyLabels: string[];
  redoHistoryLabels: string[];
  dirtySync: boolean;
  savingProject: boolean;
  lastSyncedAt: string | null;
  syncConflictVersion: number | null;
  projectJobs: JobRecord[];

  openProject: (projectId: string, goToTab?: WorkspaceTab) => Promise<void>;
  reloadActiveProject: () => Promise<void>;
  forceOverwriteCloud: () => Promise<void>;
  loadProjectJobs: () => Promise<void>;
  subscribeProjectSync: (projectId: string) => () => void;
  createProject: (input: {
    title: string;
    aspectRatio?: AspectRatio;
    templateId?: string;
    scriptLanguage?: LanguageCode;
    voiceoverLanguage?: LanguageCode;
    subtitleLanguage?: LanguageCode;
  }) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  saveActiveProject: (patch?: Partial<Project>) => Promise<void>;

  // Characters
  createCharacter: (input: {
    name: string;
    handle?: string;
    descriptionPrompt: string;
    wardrobePrompt?: string;
    stylePrompt?: string;
    voiceId: string;
    voiceLanguage: LanguageCode;
    referenceImageUrl?: string;
    visualSeed?: number;
  }) => Promise<Character>;
  updateCharacter: (id: string, patch: Partial<Character>) => Promise<void>;
  deleteCharacter: (id: string) => Promise<void>;

  // Brand Kits
  createBrandKit: (input: Partial<BrandKit> & { name: string }) => Promise<BrandKit>;

  // Script & AI Pipelines
  runScriptBreakdown: (input: {
    rawScript: string;
    scriptLanguage: LanguageCode;
    voiceoverLanguage: LanguageCode;
    subtitleLanguage: LanguageCode;
    targetWordsPerMinute?: number;
    autoRemoveFillers?: boolean;
    bilingualSubtitles?: boolean;
  }) => Promise<void>;
  updateSceneLocal: (sceneId: string, patch: Partial<Scene>) => void;
  generateSingleScene: (sceneId: string) => Promise<JobRecord | null>;
  generateAllScenes: () => Promise<JobRecord | null>;
  generateAutoCaptions: (options?: {
    subtitleLanguage?: LanguageCode;
    bilingual?: boolean;
  }) => Promise<JobRecord | null>;
  magicResize: (targetAspectRatio: AspectRatio) => Promise<void>;

  // Editor Playback, Selection & Photoshop Tools
  playheadSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  selectedTrackId: string | null;
  showSafeZones: boolean;
  snapToGrid: boolean;
  exportModalOpen: boolean;
  canvasTool: CanvasTool;
  brushColor: string;
  brushSize: number;
  brushOpacity: number;
  fgColor: string;
  bgColor: string;
  activeJobs: Record<string, JobRecord>;

  setCanvasTool: (tool: CanvasTool) => void;
  setBrushColor: (color: string) => void;
  setBrushSize: (size: number) => void;
  setBrushOpacity: (opacity: number) => void;
  setFgColor: (color: string) => void;
  setBgColor: (color: string) => void;
  swapFgBgColors: () => void;
  renameActiveProject: (title: string) => void;
  extractAudioFromClip: (clipId: string) => void;
  applyTransitionToAll: (type: TransitionType, durationSec?: number) => void;
  addAdjustmentLayer: () => void;
  jumpToHistoryIndex: (undoIndex: number) => void;
  addStrokeToClip: (clipId: string, stroke: DrawStroke) => void;
  clearClipStrokes: (clipId: string) => void;
  uploadMediaFile: (input: {
    name: string;
    mimeType: string;
    dataBase64: string;
    type: MediaAsset['type'];
  }) => Promise<MediaAsset>;
  reorderClipZIndex: (clipId: string, direction: 'up' | 'down') => void;
  setClipBlendMode: (clipId: string, blendMode: BlendMode) => void;
  toggleReverseClip: (clipId: string) => void;
  alignClipOnCanvas: (
    clipId: string,
    alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
  ) => void;
  applyBrandKitToSelected: (kitId: string) => void;
  setTrackVolume: (trackId: string, volume: number) => void;
  cleanTranscriptFillers: () => void;

  setPlayheadSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;
  selectClip: (clipId: string | null, trackId?: string | null) => void;
  toggleSafeZones: () => void;
  toggleSnapToGrid: () => void;
  setExportModalOpen: (open: boolean) => void;
  trackAndPollJob: (job: JobRecord) => void;
  startExport: (config: Partial<ExportConfig>) => Promise<JobRecord | null>;

  // Timeline & Canvas Mutators (with Undo/Redo)
  commitTimelineMutation: (mutator: (draft: TimelineState) => void, label?: string) => void;
  undo: () => void;
  redo: () => void;
  setTimelineZoom: (pxPerSec: number) => void;
  toggleRippleEdit: () => void;
  toggleMagneticSnap: () => void;
  toggleBeatSnap: () => void;

  splitClipAtPlayhead: (clipId?: string) => void;
  rippleDeleteClip: (clipId: string) => void;
  duplicateClip: (clipId: string) => void;
  freezeFrameClip: (clipId: string) => void;
  updateClip: (clipId: string, updater: (clip: TimelineClip) => TimelineClip, recordUndo?: boolean) => void;
  addKeyframeAtPlayhead: (
    clipId: string,
    property: Keyframe['property'],
    value: number
  ) => void;
  addTextOverlay: (presetTitle?: string, content?: string, x?: number, y?: number) => void;
  addShapeOverlay: (shapeType: ShapeType) => void;
  addMediaClipToTrack: (asset: MediaAsset, targetTrackType?: TrackType) => void;
  addBeatMarkerAtPlayhead: () => void;
  toggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'locked' | 'hidden') => void;
  toggleTrackAutoDucking: (trackId: string) => void;

  // Notifications
  notifications: StudioNotification[];
  pushNotice: (tone: StudioNotification['tone'], message: string) => void;
  dismissNotice: (id: string) => void;
}

const activePollTimers = new Map<string, number>();

export const useStudioStore = create<StudioStore>((set, get) => ({
  theme: 'dark',
  activeTab: 'dashboard',
  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    set({ theme });
  },
  setActiveTab: (activeTab) => set({ activeTab }),

  user: null,
  authLoading: true,
  authError: null,
  oauthSetupPrompt: null,
  clearOauthSetupPrompt: () => set({ oauthSetupPrompt: null }),
  guideOpen: false,
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  completeGuide: async () => {
    set({ guideOpen: false });
    const currentUser = get().user;
    if (currentUser && !currentUser.preferences.hasCompletedGuide) {
      try {
        const updated = await apiClient.updatePreferences({ hasCompletedGuide: true });
        set({ user: updated });
      } catch {
        // Non-blocking preference save
      }
    }
  },

  hydrateSession: async () => {
    set({ authLoading: true, authError: null });
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const authToken = params.get('authToken');
      const oauthError = params.get('authError');
      const oauthSetup = params.get('oauthSetup');
      const oauthCallback = params.get('oauthCallback');

      if (authToken) {
        setStoredToken(authToken);
      }
      if (oauthError) {
        set({ authError: oauthError });
      }
      if (oauthSetup && oauthCallback) {
        set({ oauthSetupPrompt: { provider: oauthSetup, callbackUrl: oauthCallback } });
      }
      if (authToken || oauthError || oauthSetup) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    if (!getStoredToken()) {
      set({ user: null, authLoading: false });
      return;
    }

    try {
      const user = await apiClient.getMe();
      set({
        user,
        authLoading: false,
        guideOpen: !user.preferences?.hasCompletedGuide,
      });
      get().setTheme(user.preferences?.theme ?? 'dark');
      await get().loadLibrary();
    } catch {
      setStoredToken(null);
      set({ user: null, authLoading: false });
    }
  },

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await apiClient.login({ email, password });
      setStoredToken(session.token);
      set({
        user: session.user,
        authLoading: false,
        guideOpen: !session.user.preferences?.hasCompletedGuide,
      });
      await get().loadLibrary();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Login failed',
      });
    }
  },

  register: async (input) => {
    set({ authLoading: true, authError: null });
    try {
      const session = await apiClient.register(input);
      setStoredToken(session.token);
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
      const res = await apiClient.requestPhoneOtp({ phoneNumber });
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
      const session = await apiClient.verifyPhoneOtp(input);
      setStoredToken(session.token);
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

  logout: () => {
    setStoredToken(null);
    activePollTimers.forEach((timerId) => window.clearTimeout(timerId));
    activePollTimers.clear();
    set({
      user: null,
      activeProject: null,
      projects: [],
      characters: [],
      brandKits: [],
      mediaAssets: [],
      activeTab: 'dashboard',
    });
  },

  projects: [],
  characters: [],
  brandKits: [],
  mediaAssets: [],
  loadingLibrary: false,

  loadLibrary: async () => {
    set({ loadingLibrary: true });
    try {
      const [projects, characters, brandKits, mediaAssets] = await Promise.all([
        apiClient.listProjects(),
        apiClient.listCharacters(),
        apiClient.listBrandKits(),
        apiClient.listMediaAssets(),
      ]);
      set({ projects, characters, brandKits, mediaAssets, loadingLibrary: false });
    } catch (err) {
      set({ loadingLibrary: false });
      get().pushNotice('error', err instanceof Error ? err.message : 'Failed to load workspace');
    }
  },

  activeProject: null,
  undoStack: [],
  redoStack: [],
  historyLabels: [],
  redoHistoryLabels: [],
  dirtySync: false,
  savingProject: false,
  lastSyncedAt: null,
  syncConflictVersion: null,
  projectJobs: [],

  openProject: async (projectId, goToTab = 'editor') => {
    try {
      const [project, mediaAssets, projectJobs] = await Promise.all([
        apiClient.getProject(projectId),
        apiClient.listMediaAssets(projectId),
        apiClient.listProjectJobs(projectId),
      ]);
      set({
        activeProject: project,
        mediaAssets,
        projectJobs,
        undoStack: [],
        redoStack: [],
        historyLabels: [],
        redoHistoryLabels: [],
        dirtySync: false,
        syncConflictVersion: null,
        playheadSec: 0,
        isPlaying: false,
        selectedClipId: null,
        activeTab: goToTab,
        lastSyncedAt: project.updatedAt,
      });
    } catch (err) {
      get().pushNotice('error', err instanceof Error ? err.message : 'Unable to open project');
    }
  },

  reloadActiveProject: async () => {
    const current = get().activeProject;
    if (!current) return;
    const refreshed = await apiClient.getProject(current.id);
    const projectJobs = await apiClient.listProjectJobs(current.id);
    set({
      activeProject: refreshed,
      projectJobs,
      dirtySync: false,
      syncConflictVersion: null,
      lastSyncedAt: refreshed.updatedAt,
    });
    get().pushNotice('info', `Reloaded cloud version v${refreshed.syncVersion}.`);
  },

  forceOverwriteCloud: async () => {
    const current = get().activeProject;
    if (!current) return;
    set({ savingProject: true });
    try {
      const updated = await apiClient.updateProject(current.id, {
        title: current.title,
        aspectRatio: current.aspectRatio,
        fps: current.fps,
        resolution: current.resolution,
        brandKitId: current.brandKitId,
        scriptConfig: current.scriptConfig,
        scenes: current.scenes,
        chapters: current.chapters,
        transcript: current.transcript,
        timeline: current.timeline,
        exportConfig: current.exportConfig,
        device: 'web',
      });
      set({
        activeProject: updated,
        dirtySync: false,
        savingProject: false,
        syncConflictVersion: null,
        lastSyncedAt: updated.updatedAt,
      });
      get().pushNotice('success', `Cloud updated to v${updated.syncVersion}.`);
    } catch (err) {
      set({ savingProject: false });
      get().pushNotice('error', err instanceof Error ? err.message : 'Force sync failed.');
    }
  },

  loadProjectJobs: async () => {
    const current = get().activeProject;
    if (!current) return;
    try {
      const projectJobs = await apiClient.listProjectJobs(current.id);
      set({ projectJobs });
    } catch {
      // Ignore background refresh error
    }
  },

  subscribeProjectSync: (projectId) => {
    if (typeof EventSource === 'undefined') return () => undefined;
    const token = getStoredToken();
    if (!token) return () => undefined;

    const base = API_BASE_URL.replace(/\/+$/, '');
    const url = `${base}/projects/${encodeURIComponent(projectId)}/events?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    es.addEventListener('project_updated', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          syncVersion: number;
          lastEditedByDevice: 'web' | 'mobile';
        };
        const current = get().activeProject;
        if (!current || current.id !== projectId) return;
        if (data.syncVersion <= current.syncVersion) return;

        if (!get().dirtySync) {
          void get().reloadActiveProject();
        } else {
          set({ syncConflictVersion: data.syncVersion });
          get().pushNotice(
            'info',
            `Newer cloud version v${data.syncVersion} saved from ${data.lastEditedByDevice}.`
          );
        }
      } catch {
        // Ignore malformed SSE frame
      }
    });

    es.addEventListener('job_updated', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as { job: JobRecord };
        set((state) => ({
          activeJobs: { ...state.activeJobs, [data.job.id]: data.job },
        }));
      } catch {
        // Ignore malformed SSE frame
      }
    });

    return () => {
      es.close();
    };
  },

  createProject: async (input) => {
    const tpl = input.templateId
      ? PROJECT_TEMPLATES.find((t) => t.id === input.templateId)
      : undefined;
    const project = await apiClient.createProject({
      ...input,
      aspectRatio: input.aspectRatio ?? tpl?.aspectRatio ?? '16:9',
      fps: tpl?.fps ?? 30,
    });
    const projects = await apiClient.listProjects();
    set({
      projects,
      activeProject: project,
      undoStack: [],
      redoStack: [],
      historyLabels: [],
      redoHistoryLabels: [],
      activeTab: 'script',
      lastSyncedAt: project.updatedAt,
    });
    get().pushNotice('success', `Created "${project.title}".`);
    return project;
  },

  deleteProject: async (projectId) => {
    await apiClient.deleteProject(projectId);
    const projects = await apiClient.listProjects();
    set((state) => ({
      projects,
      activeProject: state.activeProject?.id === projectId ? null : state.activeProject,
    }));
    get().pushNotice('info', 'Project deleted.');
  },

  saveActiveProject: async (patch) => {
    const current = get().activeProject;
    if (!current || get().savingProject) return;

    set({ savingProject: true });
    try {
      const updated = await apiClient.updateProject(current.id, {
        ...(patch ?? {
          title: current.title,
          aspectRatio: current.aspectRatio,
          fps: current.fps,
          resolution: current.resolution,
          brandKitId: current.brandKitId,
          scriptConfig: current.scriptConfig,
          scenes: current.scenes,
          chapters: current.chapters,
          transcript: current.transcript,
          timeline: current.timeline,
          exportConfig: current.exportConfig,
        }),
        device: 'web',
        expectedSyncVersion: current.syncVersion,
      });

      const projects = await apiClient.listProjects();
      set({
        activeProject: updated,
        projects,
        dirtySync: false,
        savingProject: false,
        syncConflictVersion: null,
        lastSyncedAt: updated.updatedAt,
      });
    } catch (err) {
      set({ savingProject: false });
      if (err instanceof FrameLineApiError && err.status === 409) {
        const serverVer =
          typeof err.details?.serverSyncVersion === 'number'
            ? err.details.serverSyncVersion
            : current.syncVersion + 1;
        set({ syncConflictVersion: serverVer });
      }
      get().pushNotice(
        'error',
        err instanceof Error ? err.message : 'Cloud sync failed. Reload project if edited on mobile.'
      );
    }
  },

  createCharacter: async (input) => {
    const created = await apiClient.createCharacter(input);
    set((state) => ({ characters: [created, ...state.characters] }));
    get().pushNotice('success', `Saved character @${created.handle}`);
    return created;
  },

  updateCharacter: async (id, patch) => {
    const updated = await apiClient.updateCharacter(id, patch);
    set((state) => ({
      characters: state.characters.map((c) => (c.id === id ? updated : c)),
    }));
    get().pushNotice('success', `Updated @${updated.handle}`);
  },

  deleteCharacter: async (id) => {
    await apiClient.deleteCharacter(id);
    set((state) => ({
      characters: state.characters.filter((c) => c.id !== id),
    }));
    get().pushNotice('info', 'Character removed.');
  },

  createBrandKit: async (input) => {
    const created = await apiClient.createBrandKit(input);
    set((state) => ({ brandKits: [created, ...state.brandKits] }));
    get().pushNotice('success', `Brand Kit "${created.name}" created.`);
    return created;
  },

  runScriptBreakdown: async (input) => {
    const current = get().activeProject;
    if (!current) return;
    const res = await apiClient.breakdownScript(current.id, input);
    set({
      activeProject: res.project,
      dirtySync: false,
      lastSyncedAt: res.project.updatedAt,
    });
    get().pushNotice(
      'success',
      `Split into ${res.scenes.length} timed visual beats (${res.chapters.length} chapters).`
    );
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

  generateSingleScene: async (sceneId) => {
    const current = get().activeProject;
    if (!current) return null;
    if (get().dirtySync) {
      await get().saveActiveProject();
    }
    const job = await apiClient.generateSceneMedia(current.id, sceneId);
    get().trackAndPollJob(job);
    get().pushNotice('info', 'Queued AI scene video & voiceover generation.');
    return job;
  },

  generateAllScenes: async () => {
    const current = get().activeProject;
    if (!current) return null;
    if (get().dirtySync) {
      await get().saveActiveProject();
    }
    const job = await apiClient.generateAllScenes(current.id);
    get().trackAndPollJob(job);
    get().pushNotice('info', 'Generating all scenes & syncing multi-track timeline...');
    return job;
  },

  generateAutoCaptions: async (options) => {
    const current = get().activeProject;
    if (!current) return null;
    const job = await apiClient.generateAutoCaptions(current.id, options);
    get().trackAndPollJob(job);
    get().pushNotice('info', 'Generating AI Auto-Captions & Descript transcript...');
    return job;
  },

  magicResize: async (targetAspectRatio) => {
    const current = get().activeProject;
    if (!current) return;
    if (get().dirtySync) {
      await get().saveActiveProject();
    }
    const resized = await apiClient.magicResize(current.id, targetAspectRatio);
    set({
      activeProject: resized,
      lastSyncedAt: resized.updatedAt,
    });
    get().pushNotice('success', `Magic Resized canvas & overlays to ${targetAspectRatio}.`);
  },

  playheadSec: 0,
  isPlaying: false,
  selectedClipId: null,
  selectedTrackId: null,
  showSafeZones: true,
  snapToGrid: true,
  exportModalOpen: false,
  canvasTool: 'select',
  brushColor: '#2563EB',
  brushSize: 6,
  brushOpacity: 1,
  fgColor: '#2563EB',
  bgColor: '#FFFFFF',
  activeJobs: {},

  setCanvasTool: (canvasTool) => set({ canvasTool }),
  setBrushColor: (brushColor) => set({ brushColor, fgColor: brushColor }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setBrushOpacity: (brushOpacity) => set({ brushOpacity: Math.max(0.1, Math.min(1, brushOpacity)) }),
  setFgColor: (fgColor) => set({ fgColor, brushColor: fgColor }),
  setBgColor: (bgColor) => set({ bgColor }),
  swapFgBgColors: () =>
    set((s) => ({
      fgColor: s.bgColor,
      bgColor: s.fgColor,
      brushColor: s.bgColor,
    })),

  renameActiveProject: (title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    set((state) => ({
      dirtySync: true,
      activeProject: state.activeProject ? { ...state.activeProject, title: trimmed } : null,
    }));
  },

  extractAudioFromClip: (clipId) => {
    const newAudioId = `aud_${Date.now().toString(36)}`;
    let extractedName = '';
    get().commitTimelineMutation((tl) => {
      let sourceClip: TimelineClip | undefined;
      for (const track of tl.tracks) {
        const found = track.clips.find((c) => c.id === clipId);
        if (found) {
          sourceClip = found;
          break;
        }
      }
      if (!sourceClip) return;
      extractedName = sourceClip.name;
      sourceClip.audio = {
        volume: 0,
        muted: true,
        fadeInSec: sourceClip.audio?.fadeInSec ?? 0,
        fadeOutSec: sourceClip.audio?.fadeOutSec ?? 0,
        pitchSemitones: sourceClip.audio?.pitchSemitones ?? 0,
        studioSound: sourceClip.audio?.studioSound ?? false,
        noiseReduction: sourceClip.audio?.noiseReduction ?? 0,
        dialogueLeveler: sourceClip.audio?.dialogueLeveler ?? false,
        beatMarkers: sourceClip.audio?.beatMarkers ?? [],
        waveformPeaks: sourceClip.audio?.waveformPeaks,
      };
      const audioTrack =
        tl.tracks.find((t) => t.type === 'music_sfx') ??
        tl.tracks.find((t) => t.type === 'voiceover') ??
        tl.tracks[tl.tracks.length - 1];
      if (!audioTrack) return;
      audioTrack.clips.push({
        id: newAudioId,
        trackId: audioTrack.id,
        kind: 'music',
        name: `${sourceClip.name} (Audio)`,
        assetId: sourceClip.assetId,
        mediaUrl: sourceClip.mediaUrl,
        startTimeSec: sourceClip.startTimeSec,
        durationSec: sourceClip.durationSec,
        sourceInSec: sourceClip.sourceInSec,
        sourceOutSec: sourceClip.sourceOutSec,
        speed: sourceClip.speed,
        transform: createDefaultTransform(1),
        keyframes: [],
        blendMode: 'normal',
        audio: {
          volume: 1,
          muted: false,
          fadeInSec: 0.2,
          fadeOutSec: 0.3,
          pitchSemitones: 0,
          studioSound: false,
          noiseReduction: 0,
          dialogueLeveler: false,
          beatMarkers: sourceClip.audio?.beatMarkers ?? [],
          waveformPeaks: sourceClip.audio?.waveformPeaks,
        },
      });
    }, 'Extract Audio');
    if (extractedName) {
      set({ selectedClipId: newAudioId });
      get().pushNotice('success', `Extracted audio from "${extractedName}".`);
    }
  },

  applyTransitionToAll: (type, durationSec = 0.6) => {
    get().commitTimelineMutation((tl) => {
      const mainTrack = tl.tracks.find((t) => t.type === 'video');
      if (!mainTrack) return;
      const sorted = [...mainTrack.clips].sort((a, b) => a.startTimeSec - b.startTimeSec);
      sorted.forEach((clip, idx) => {
        if (idx > 0) {
          clip.transitionIn = { type, durationSec, easing: 'easeInOut' };
        }
        if (idx < sorted.length - 1) {
          clip.transitionOut = { type, durationSec, easing: 'easeInOut' };
        }
      });
    }, `Apply ${type.replace(/_/g, ' ')} to all`);
    get().pushNotice('success', `Applied "${type.replace(/_/g, ' ')}" transition across clips.`);
  },

  addAdjustmentLayer: () => {
    const { playheadSec } = get();
    const newId = `adj_${Date.now().toString(36)}`;
    get().commitTimelineMutation((tl) => {
      const adjTrack = tl.tracks.find((t) => t.type === 'adjustment') ?? tl.tracks[0];
      if (!adjTrack) return;
      adjTrack.clips.push({
        id: newId,
        trackId: adjTrack.id,
        kind: 'adjustment',
        name: 'Color Grade Layer',
        startTimeSec: Math.round(playheadSec * 100) / 100,
        durationSec: 5,
        sourceInSec: 0,
        sourceOutSec: 5,
        speed: 1,
        transform: createDefaultTransform(15),
        keyframes: [],
        blendMode: 'normal',
        colorGrade: {
          lutIntensity: 100,
          exposure: 8,
          contrast: 12,
          saturation: 10,
          temperature: 6,
          tint: 0,
          highlights: 0,
          shadows: 5,
          vignette: 20,
          sharpen: 10,
          hueShift: 0,
          blurPx: 0,
        },
      });
    }, 'Add Adjustment Layer');
    set({ selectedClipId: newId });
  },

  jumpToHistoryIndex: (undoIndex) => {
    const { undoStack, redoStack, historyLabels, redoHistoryLabels, activeProject } = get();
    if (!activeProject) return;
    // Combine timeline snapshots cleanly: [...undoStack, current, ...reversed redoStack]
    const allStates = [
      ...undoStack,
      structuredClone(activeProject.timeline),
      ...[...redoStack].reverse(),
    ];
    const allLabels = [...historyLabels, 'Current State', ...[...redoHistoryLabels].reverse()];
    if (undoIndex < 0 || undoIndex >= allStates.length) return;
    const targetTimeline = structuredClone(allStates[undoIndex]!);
    const nextUndo = allStates.slice(0, undoIndex);
    const nextRedo = allStates.slice(undoIndex + 1).reverse();
    const nextLabels = allLabels.slice(0, undoIndex);
    const nextRedoLabels = allLabels.slice(undoIndex + 1).reverse();
    set({
      undoStack: nextUndo,
      redoStack: nextRedo,
      historyLabels: nextLabels,
      redoHistoryLabels: nextRedoLabels,
      dirtySync: true,
      activeProject: { ...activeProject, timeline: targetTimeline },
    });
  },

  addStrokeToClip: (clipId, stroke) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      drawStrokes: [...(clip.drawStrokes ?? []), stroke],
    }));
  },

  clearClipStrokes: (clipId) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      drawStrokes: [],
    }));
  },

  uploadMediaFile: async (input) => {
    const asset = await apiClient.uploadMediaFile({
      ...input,
      projectId: get().activeProject?.id,
    });
    set((state) => ({ mediaAssets: [asset, ...state.mediaAssets] }));
    get().pushNotice('success', `Added "${asset.name}" to Media Library.`);
    return asset;
  },

  reorderClipZIndex: (clipId, direction) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      transform: {
        ...clip.transform,
        zIndex: Math.max(1, clip.transform.zIndex + (direction === 'up' ? 1 : -1)),
      },
    }));
  },

  setClipBlendMode: (clipId, blendMode) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      blendMode,
    }));
  },

  toggleReverseClip: (clipId) => {
    get().updateClip(clipId, (clip) => ({
      ...clip,
      reversed: !clip.reversed,
    }));
  },

  alignClipOnCanvas: (clipId, alignment) => {
    get().updateClip(clipId, (clip) => {
      const halfW = clip.transform.width / 2;
      const halfH = clip.transform.height / 2;
      let nextX = clip.transform.x;
      let nextY = clip.transform.y;
      if (alignment === 'left') nextX = Math.max(0.05, halfW);
      if (alignment === 'center') nextX = 0.5;
      if (alignment === 'right') nextX = Math.min(0.95, 1 - halfW);
      if (alignment === 'top') nextY = Math.max(0.05, halfH);
      if (alignment === 'middle') nextY = 0.5;
      if (alignment === 'bottom') nextY = Math.min(0.95, 1 - halfH);
      return {
        ...clip,
        transform: { ...clip.transform, x: nextX, y: nextY },
      };
    });
  },

  applyBrandKitToSelected: (kitId) => {
    const kit = get().brandKits.find((k) => k.id === kitId);
    const clipId = get().selectedClipId;
    if (!kit || !clipId) return;
    get().updateClip(clipId, (clip) => ({
      ...clip,
      text: clip.text
        ? {
            ...clip.text,
            color: kit.textColor,
            backgroundColor: kit.primaryColor,
            fontFamily: kit.headingFont,
          }
        : clip.text,
      shape: clip.shape
        ? {
            ...clip.shape,
            fillColor: kit.primaryColor,
            strokeColor: kit.secondaryColor,
          }
        : clip.shape,
    }));
    get().pushNotice('success', `Applied "${kit.name}" palette to layer.`);
  },

  setTrackVolume: (trackId, volume) => {
    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.id === trackId);
      if (track) track.volume = Math.max(0, Math.min(2, volume));
    });
  },

  cleanTranscriptFillers: () => {
    set((state) => {
      if (!state.activeProject) return state;
      const cleanedTranscript = state.activeProject.transcript.map((seg) => ({
        ...seg,
        words: seg.words.map((w) => (w.isFiller ? { ...w, deleted: true } : w)),
        text: seg.words
          .filter((w) => !w.isFiller)
          .map((w) => w.word)
          .join(' '),
      }));
      return {
        dirtySync: true,
        activeProject: {
          ...state.activeProject,
          transcript: cleanedTranscript,
        },
      };
    });
    get().pushNotice('info', 'Removed filler words (um/uh) from transcript.');
  },

  setPlayheadSec: (sec) => {
    const duration = get().activeProject?.timeline.durationSec ?? 0;
    const clamped = Math.max(0, duration > 0 ? Math.min(duration, sec) : sec);
    set({ playheadSec: clamped });
  },

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  selectClip: (selectedClipId, selectedTrackId = null) =>
    set({ selectedClipId, selectedTrackId }),

  toggleSafeZones: () => set((s) => ({ showSafeZones: !s.showSafeZones })),
  toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),

  trackAndPollJob: (initialJob) => {
    set((state) => ({
      activeJobs: { ...state.activeJobs, [initialJob.id]: initialJob },
    }));

    const poll = async () => {
      try {
        const latest = await apiClient.getJob(initialJob.id);
        set((state) => ({
          activeJobs: { ...state.activeJobs, [latest.id]: latest },
        }));

        if (latest.status === 'completed') {
          activePollTimers.delete(initialJob.id);
          const current = get().activeProject;
          if (current && current.id === latest.projectId) {
            const refreshed = await apiClient.getProject(current.id);
            const mediaAssets = await apiClient.listMediaAssets(current.id);
            set({
              activeProject: refreshed,
              mediaAssets,
              lastSyncedAt: refreshed.updatedAt,
            });
          }
          get().pushNotice('success', latest.stageLabel || 'Job completed.');
          return;
        }

        if (latest.status === 'failed' || latest.status === 'cancelled') {
          activePollTimers.delete(initialJob.id);
          get().pushNotice('error', latest.errorMessage || latest.stageLabel || 'Job stopped.');
          return;
        }

        const timerId = window.setTimeout(() => {
          void poll();
        }, 700);
        activePollTimers.set(initialJob.id, timerId);
      } catch {
        activePollTimers.delete(initialJob.id);
      }
    };

    const timerId = window.setTimeout(() => {
      void poll();
    }, 450);
    activePollTimers.set(initialJob.id, timerId);
  },

  startExport: async (config) => {
    const current = get().activeProject;
    if (!current) return null;
    if (get().dirtySync) {
      await get().saveActiveProject();
    }
    const job = await apiClient.startExport(current.id, config);
    get().trackAndPollJob(job);
    return job;
  },

  commitTimelineMutation: (mutator, label = 'Edit Layer / Timeline') => {
    const current = get().activeProject;
    if (!current) return;

    const prevSnapshot = structuredClone(current.timeline);
    const nextTimeline = structuredClone(current.timeline);
    mutator(nextTimeline);
    nextTimeline.durationSec = calculateTimelineDuration(nextTimeline.tracks);

    set((state) => ({
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_HISTORY - 1)), prevSnapshot],
      historyLabels: [...state.historyLabels.slice(-(MAX_UNDO_HISTORY - 1)), label],
      redoStack: [],
      redoHistoryLabels: [],
      dirtySync: true,
      activeProject: state.activeProject
        ? { ...state.activeProject, timeline: nextTimeline }
        : null,
    }));
  },

  undo: () => {
    const { undoStack, historyLabels, activeProject } = get();
    if (!activeProject || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1]!;
    const lastLabel = historyLabels[historyLabels.length - 1] ?? 'Edit';
    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
      historyLabels: state.historyLabels.slice(0, -1),
      redoStack: [...state.redoStack, structuredClone(activeProject.timeline)],
      redoHistoryLabels: [...state.redoHistoryLabels, lastLabel],
      dirtySync: true,
      activeProject: { ...activeProject, timeline: previous },
    }));
  },

  redo: () => {
    const { redoStack, redoHistoryLabels, activeProject } = get();
    if (!activeProject || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    const nextLabel = redoHistoryLabels[redoHistoryLabels.length - 1] ?? 'Edit';
    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
      redoHistoryLabels: state.redoHistoryLabels.slice(0, -1),
      undoStack: [...state.undoStack, structuredClone(activeProject.timeline)],
      historyLabels: [...state.historyLabels, nextLabel],
      dirtySync: true,
      activeProject: { ...activeProject, timeline: next },
    }));
  },

  setTimelineZoom: (pxPerSec) => {
    const clamped = Math.max(8, Math.min(200, pxPerSec));
    set((state) => {
      if (!state.activeProject) return state;
      return {
        activeProject: {
          ...state.activeProject,
          timeline: { ...state.activeProject.timeline, zoomPixelsPerSec: clamped },
        },
      };
    });
  },

  toggleRippleEdit: () =>
    get().commitTimelineMutation((tl) => {
      tl.rippleEditEnabled = !tl.rippleEditEnabled;
    }),

  toggleMagneticSnap: () =>
    get().commitTimelineMutation((tl) => {
      tl.magneticSnapping = !tl.magneticSnapping;
    }),

  toggleBeatSnap: () =>
    get().commitTimelineMutation((tl) => {
      tl.beatSnapEnabled = !tl.beatSnapEnabled;
    }),

  splitClipAtPlayhead: (clipIdOverride) => {
    const { activeProject, selectedClipId, playheadSec } = get();
    if (!activeProject) return;
    const targetId = clipIdOverride ?? selectedClipId;

    get().commitTimelineMutation((tl) => {
      for (const track of tl.tracks) {
        if (track.locked) continue;
        const idx = track.clips.findIndex((c) => {
          if (targetId && c.id !== targetId) return false;
          return playheadSec > c.startTimeSec + 0.1 && playheadSec < c.startTimeSec + c.durationSec - 0.1;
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
          keyframes: orig.keyframes
            .filter((k) => k.timeSec >= leftDuration)
            .map((k) => ({ ...k, timeSec: Math.round((k.timeSec - leftDuration) * 100) / 100 })),
        };

        track.clips.splice(idx, 1, leftClip, rightClip);
        set({ selectedClipId: rightClip.id, selectedTrackId: track.id });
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

  duplicateClip: (clipId) => {
    get().commitTimelineMutation((tl) => {
      for (const track of tl.tracks) {
        const orig = track.clips.find((c) => c.id === clipId);
        if (!orig) continue;
        const copy: TimelineClip = {
          ...structuredClone(orig),
          id: `${orig.id}_dup_${Date.now().toString(36)}`,
          name: `${orig.name} Copy`,
          startTimeSec: Math.round((orig.startTimeSec + orig.durationSec) * 100) / 100,
        };
        track.clips.push(copy);
        set({ selectedClipId: copy.id, selectedTrackId: track.id });
        break;
      }
    });
  },

  freezeFrameClip: (clipId) => {
    const { playheadSec } = get();
    get().commitTimelineMutation((tl) => {
      for (const track of tl.tracks) {
        const orig = track.clips.find((c) => c.id === clipId);
        if (!orig) continue;
        const freezeClip: TimelineClip = {
          ...structuredClone(orig),
          id: `${orig.id}_freeze_${Date.now().toString(36)}`,
          name: `${orig.name} (Freeze 3s)`,
          startTimeSec: Math.max(orig.startTimeSec, playheadSec),
          durationSec: 3,
          speed: 1,
          frozen: true,
        };
        track.clips.push(freezeClip);
        set({ selectedClipId: freezeClip.id, selectedTrackId: track.id });
        break;
      }
    });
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

  addKeyframeAtPlayhead: (clipId, property, value) => {
    const { playheadSec } = get();
    get().updateClip(clipId, (clip) => {
      const localTime = Math.max(
        0,
        Math.min(clip.durationSec, Math.round((playheadSec - clip.startTimeSec) * 100) / 100)
      );
      const filtered = clip.keyframes.filter(
        (k) => !(k.property === property && Math.abs(k.timeSec - localTime) < 0.08)
      );
      return {
        ...clip,
        keyframes: [
          ...filtered,
          {
            id: `kf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            timeSec: localTime,
            property,
            value,
            easing: 'easeInOut' as const,
          },
        ].sort((a, b) => a.timeSec - b.timeSec),
      };
    });
  },

  addTextOverlay: (presetTitle = 'Studio Title', content = 'FrameLine Studio', x = 0.5, y = 0.25) => {
    const { playheadSec } = get();
    const preset = CAPTION_STYLE_PRESETS.minimal_studio;
    const newId = `txt_${Date.now().toString(36)}`;

    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.type === 'text_caption') ?? tl.tracks[0];
      if (!track) return;
      track.clips.push({
        id: newId,
        trackId: track.id,
        kind: 'text',
        name: presetTitle,
        startTimeSec: Math.round(playheadSec * 100) / 100,
        durationSec: 4,
        sourceInSec: 0,
        sourceOutSec: 4,
        speed: 1,
        transform: {
          ...createDefaultTransform(12),
          x,
          y,
          width: 0.65,
          height: 0.14,
        },
        keyframes: [],
        blendMode: 'normal',
        text: {
          content,
          fontFamily: preset.fontFamily,
          fontSize: 40,
          fontWeight: 700,
          color: '#F4F4F5',
          backgroundColor: 'rgba(27, 27, 31, 0.84)',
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

  addShapeOverlay: (shapeType) => {
    const { playheadSec } = get();
    const newId = `shp_${Date.now().toString(36)}`;
    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.type === 'broll_overlay') ?? tl.tracks[0];
      if (!track) return;
      track.clips.push({
        id: newId,
        trackId: track.id,
        kind: 'shape',
        name: shapeType.replace(/_/g, ' '),
        startTimeSec: Math.round(playheadSec * 100) / 100,
        durationSec: 4,
        sourceInSec: 0,
        sourceOutSec: 4,
        speed: 1,
        transform: {
          ...createDefaultTransform(8),
          x: 0.5,
          y: 0.5,
          width: shapeType === 'lower_third' ? 0.55 : 0.28,
          height: shapeType === 'lower_third' ? 0.12 : 0.2,
        },
        keyframes: [],
        blendMode: 'normal',
        shape: {
          shapeType,
          fillColor: '#2563EB',
          strokeColor: '#F4F4F5',
          strokeWidth: 2,
          cornerRadius: shapeType === 'circle' ? 999 : 10,
          animationIn: 'scale_pop',
          animationOut: 'fade',
        },
      });
    });
    set({ selectedClipId: newId });
  },

  addMediaClipToTrack: (asset, targetTrackType) => {
    const { playheadSec } = get();
    const resolvedType: TrackType =
      targetTrackType ??
      (asset.type === 'audio' ? 'music_sfx' : asset.type === 'image' ? 'broll_overlay' : 'video');
    const resolvedKind: ClipKind =
      asset.type === 'audio' ? 'music' : asset.type === 'image' ? 'image' : 'video';
    const newId = `clip_${Date.now().toString(36)}`;
    const durationSec = Math.max(2, asset.durationSec ?? 5);

    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.type === resolvedType) ?? tl.tracks[0];
      if (!track) return;
      track.clips.push({
        id: newId,
        trackId: track.id,
        kind: resolvedKind,
        name: asset.name,
        assetId: asset.id,
        mediaUrl: asset.url,
        thumbnailUrl: asset.thumbnailUrl,
        startTimeSec: Math.round(playheadSec * 100) / 100,
        durationSec,
        sourceInSec: 0,
        sourceOutSec: durationSec,
        speed: 1,
        transform:
          resolvedType === 'broll_overlay'
            ? { ...createDefaultTransform(6), x: 0.72, y: 0.3, width: 0.36, height: 0.36 }
            : createDefaultTransform(1),
        keyframes: [],
        blendMode: 'normal',
        audio:
          resolvedKind === 'music'
            ? {
                volume: 0.65,
                muted: false,
                fadeInSec: 0.5,
                fadeOutSec: 0.8,
                pitchSemitones: 0,
                studioSound: false,
                noiseReduction: 0,
                dialogueLeveler: false,
                beatMarkers: asset.beatMarkers ?? [],
                waveformPeaks: asset.waveformPeaks,
              }
            : undefined,
      });
    });
    set({ selectedClipId: newId });
  },

  addBeatMarkerAtPlayhead: () => {
    const { playheadSec } = get();
    get().commitTimelineMutation((tl) => {
      tl.markers.push({
        id: `beat_${Date.now().toString(36)}`,
        timeSec: Math.round(playheadSec * 100) / 100,
        label: 'Beat',
        type: 'beat',
        color: '#D97706',
      });
    });
  },

  toggleTrackFlag: (trackId, flag) => {
    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.id === trackId);
      if (track) {
        track[flag] = !track[flag];
      }
    });
  },

  toggleTrackAutoDucking: (trackId) => {
    get().commitTimelineMutation((tl) => {
      const track = tl.tracks.find((t) => t.id === trackId);
      if (!track) return;
      if (!track.autoDucking) {
        track.autoDucking = {
          enabled: true,
          triggerTrackTypes: ['voiceover'],
          reductionDb: -14,
          attackMs: 180,
          releaseMs: 420,
        };
      } else {
        track.autoDucking.enabled = !track.autoDucking.enabled;
      }
    });
  },

  notifications: [],
  pushNotice: (tone, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({
      notifications: [...state.notifications.slice(-3), { id, tone, message }],
    }));
    window.setTimeout(() => {
      get().dismissNotice(id);
    }, 4500);
  },
  dismissNotice: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    })),
}));

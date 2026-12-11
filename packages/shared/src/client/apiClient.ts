import type { Character } from '../types/character';
import type { ApiErrorPayload, ApiResponse, AspectRatio, FrameRate, LanguageCode } from '../types/common';
import type {
  ExportConfig,
  JobRecord,
  MediaAsset,
  Project,
  ProjectSummary,
  ProjectTemplate,
} from '../types/project';
import type { ChapterMarker, Scene } from '../types/script';
import type { AuthProvider, AuthSession, BrandKit, User, UserPreferences } from '../types/user';
import type { ScriptPacingSummary } from '../utils/pacing';

export class FrameLineApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(message: string, status: number, code = 'API_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'FrameLineApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null | Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export interface CreateProjectInput {
  title: string;
  description?: string;
  aspectRatio?: AspectRatio;
  fps?: FrameRate;
  templateId?: string;
  scriptLanguage?: LanguageCode;
  voiceoverLanguage?: LanguageCode;
  subtitleLanguage?: LanguageCode;
}

export interface CreateCharacterInput {
  name: string;
  handle?: string;
  descriptionPrompt: string;
  wardrobePrompt?: string;
  stylePrompt?: string;
  negativePrompt?: string;
  visualSeed?: number;
  referenceImageUrl?: string;
  voiceId: string;
  voiceLanguage: LanguageCode;
  voiceAccent?: string;
  tags?: string[];
}

export interface BreakdownRequestInput {
  rawScript: string;
  scriptLanguage: LanguageCode;
  voiceoverLanguage: LanguageCode;
  subtitleLanguage: LanguageCode;
  targetWordsPerMinute?: number;
  minBeatSec?: number;
  maxBeatSec?: number;
}

/**
 * Cross-platform REST client shared identically by React Web (Vite) and React Native (Expo).
 */
export class FrameLineApiClient {
  private readonly baseUrl: string;
  private readonly getToken?: () => string | null | Promise<string | null>;
  private readonly fetchFn: typeof fetch;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.getToken = config.getToken;
    this.fetchFn = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getToken ? await this.getToken() : null;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const payload = (await response.json().catch(() => null)) as
      | ApiResponse<T>
      | ApiErrorPayload
      | null;

    if (!response.ok || !payload || !payload.success) {
      const errPayload = payload && !payload.success ? payload.error : undefined;
      throw new FrameLineApiError(
        errPayload?.message ?? `Request failed with status ${response.status}`,
        response.status,
        errPayload?.code ?? 'HTTP_ERROR',
        errPayload?.details
      );
    }

    return payload.data;
  }

  getAuthProviders(): Promise<
    Record<
      'google' | 'facebook' | 'telegram' | 'apple',
      { configured: boolean; callbackUrl: string; requiredEnv: string[] }
    >
  > {
    return this.request('/auth/providers');
  }

  lookupIdentifier(identifier: string): Promise<{
    kind: 'email' | 'phone';
    exists: boolean;
    identifier: string;
  }> {
    return this.request('/auth/lookup', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  }

  // --- Auth ---
  requestEmailVerification(body: { email: string }): Promise<{
    challengeId: string;
    email: string;
    expiresInSec: number;
    devCode?: string;
  }> {
    return this.request('/auth/email/request-code', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  register(body: {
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
  }): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  login(body: { email: string; password: string }): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  requestPhoneOtp(body: { phoneNumber: string }): Promise<{
    challengeId: string;
    phoneNumber: string;
    expiresInSec: number;
    devOtp?: string;
  }> {
    return this.request('/auth/phone/request-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  verifyPhoneOtp(body: {
    phoneNumber: string;
    challengeId: string;
    otp: string;
    name?: string;
  }): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/phone/verify-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  oauthLogin(body: {
    provider: Exclude<AuthProvider, 'email' | 'phone'>;
    email?: string;
    phoneNumber?: string;
    telegramUsername?: string;
    name: string;
    providerAccountId?: string;
    avatarUrl?: string;
  }): Promise<AuthSession> {
    return this.request<AuthSession>('/auth/oauth', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getMe(): Promise<User> {
    return this.request<User>('/auth/me');
  }

  updatePreferences(patch: Partial<UserPreferences>): Promise<User> {
    return this.request<User>('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  // --- Projects ---
  listProjects(): Promise<ProjectSummary[]> {
    return this.request<ProjectSummary[]>('/projects');
  }

  createProject(input: CreateProjectInput): Promise<Project> {
    return this.request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getProject(projectId: string): Promise<Project> {
    return this.request<Project>(`/projects/${encodeURIComponent(projectId)}`);
  }

  updateProject(
    projectId: string,
    patch: Partial<Project> & { device?: 'web' | 'mobile'; expectedSyncVersion?: number }
  ): Promise<Project> {
    return this.request<Project>(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  getSyncStatus(projectId: string): Promise<{
    projectId: string;
    syncVersion: number;
    lastEditedByDevice: 'web' | 'mobile';
    updatedAt: string;
  }> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/sync-status`);
  }

  magicResize(projectId: string, targetAspectRatio: AspectRatio): Promise<Project> {
    return this.request<Project>(`/projects/${encodeURIComponent(projectId)}/magic-resize`, {
      method: 'POST',
      body: JSON.stringify({ targetAspectRatio }),
    });
  }

  deleteProject(projectId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
  }

  // --- Script & AI Generation ---
  breakdownScript(
    projectId: string,
    input: BreakdownRequestInput & { autoRemoveFillers?: boolean; bilingualSubtitles?: boolean }
  ): Promise<{
    project: Project;
    scenes: Scene[];
    chapters: ChapterMarker[];
    pacing: ScriptPacingSummary;
    matchedCharacters: Character[];
  }> {
    return this.request(
      `/projects/${encodeURIComponent(projectId)}/script/breakdown`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }

  generateSceneMedia(projectId: string, sceneId: string): Promise<JobRecord> {
    return this.request<JobRecord>(
      `/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/generate`,
      { method: 'POST' }
    );
  }

  generateAllScenes(projectId: string): Promise<JobRecord> {
    return this.request<JobRecord>(
      `/projects/${encodeURIComponent(projectId)}/scenes/generate-all`,
      { method: 'POST' }
    );
  }

  generateAutoCaptions(
    projectId: string,
    options?: { subtitleLanguage?: LanguageCode; bilingual?: boolean }
  ): Promise<JobRecord> {
    return this.request<JobRecord>(
      `/projects/${encodeURIComponent(projectId)}/captions/generate`,
      {
        method: 'POST',
        body: JSON.stringify(options ?? {}),
      }
    );
  }

  // --- Characters ---
  listCharacters(): Promise<Character[]> {
    return this.request<Character[]>('/characters');
  }

  createCharacter(input: CreateCharacterInput): Promise<Character> {
    return this.request<Character>('/characters', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateCharacter(characterId: string, patch: Partial<CreateCharacterInput>): Promise<Character> {
    return this.request<Character>(`/characters/${encodeURIComponent(characterId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  deleteCharacter(characterId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/characters/${encodeURIComponent(characterId)}`, {
      method: 'DELETE',
    });
  }

  // --- Brand Kits & Templates & Media ---
  listBrandKits(): Promise<BrandKit[]> {
    return this.request<BrandKit[]>('/brand-kits');
  }

  createBrandKit(input: Partial<BrandKit> & { name: string }): Promise<BrandKit> {
    return this.request<BrandKit>('/brand-kits', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  listTemplates(): Promise<ProjectTemplate[]> {
    return this.request<ProjectTemplate[]>('/templates');
  }

  listMediaAssets(projectId?: string): Promise<MediaAsset[]> {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return this.request<MediaAsset[]>(`/media${query}`);
  }

  createMediaAsset(input: Omit<MediaAsset, 'id' | 'userId' | 'createdAt'>): Promise<MediaAsset> {
    return this.request<MediaAsset>('/media', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  uploadMediaFile(input: {
    projectId?: string;
    name: string;
    mimeType: string;
    dataBase64: string;
    type: MediaAsset['type'];
    durationSec?: number;
    width?: number;
    height?: number;
  }): Promise<MediaAsset> {
    return this.request<MediaAsset>('/media/upload', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  deleteMediaAsset(assetId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/media/${encodeURIComponent(assetId)}`, {
      method: 'DELETE',
    });
  }

  // --- Cloud Export & Job Polling ---
  startExport(projectId: string, exportConfig: Partial<ExportConfig>): Promise<JobRecord> {
    return this.request<JobRecord>(`/projects/${encodeURIComponent(projectId)}/export`, {
      method: 'POST',
      body: JSON.stringify(exportConfig),
    });
  }

  getJob(jobId: string): Promise<JobRecord> {
    return this.request<JobRecord>(`/jobs/${encodeURIComponent(jobId)}`);
  }

  cancelJob(jobId: string): Promise<JobRecord> {
    return this.request<JobRecord>(`/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    });
  }

  listProjectJobs(projectId: string): Promise<JobRecord[]> {
    return this.request<JobRecord[]>(`/projects/${encodeURIComponent(projectId)}/jobs`);
  }
}

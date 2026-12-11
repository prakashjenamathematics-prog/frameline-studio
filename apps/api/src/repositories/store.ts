import type {
  AuthProvider,
  BrandKit,
  Character,
  JobRecord,
  MediaAsset,
  Project,
  ProjectSummary,
  User,
  UserPreferences,
} from '@frameline/shared';
import {
  DEFAULT_WORDS_PER_MINUTE,
  MAX_VIDEO_DURATION_SEC,
  calculateTimelineDuration,
  createDefaultTimelineState,
} from '@frameline/shared';
import mongoose from 'mongoose';
import { isDatabaseConnected } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import {
  BrandKitModel,
  CharacterModel,
  JobModel,
  MediaAssetModel,
  ProjectModel,
  UserModel,
  normalizeCharacterHandle,
} from '../models';

export interface StoredUserRecord {
  user: User;
  passwordHash?: string;
}

export interface CreateUserInput {
  name: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  birthMonth?: number;
  birthYear?: number;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  email?: string;
  phoneNumber?: string;
  telegramUsername?: string;
  authProvider?: AuthProvider;
  providerAccountId?: string;
  avatarUrl?: string;
  passwordHash?: string;
}

export interface DataStore {
  readonly mode: 'mongodb' | 'memory';

  // Users
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserByPhone(phoneNumber: string): Promise<StoredUserRecord | null>;
  findUserByProvider(provider: AuthProvider, accountId: string): Promise<StoredUserRecord | null>;
  findUserById(userId: string): Promise<User | null>;
  createUser(input: CreateUserInput): Promise<User>;
  updateUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<User>;

  // Brand Kits
  listBrandKits(userId: string): Promise<BrandKit[]>;
  createBrandKit(userId: string, input: Partial<BrandKit> & { name: string }): Promise<BrandKit>;
  updateBrandKit(userId: string, brandKitId: string, patch: Partial<BrandKit>): Promise<BrandKit | null>;
  deleteBrandKit(userId: string, brandKitId: string): Promise<boolean>;

  // Characters
  listCharacters(userId: string): Promise<Character[]>;
  findCharactersByHandles(userId: string, handles: string[]): Promise<Character[]>;
  createCharacter(
    userId: string,
    input: Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Character>;
  updateCharacter(
    userId: string,
    characterId: string,
    patch: Partial<Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<Character | null>;
  deleteCharacter(userId: string, characterId: string): Promise<boolean>;

  // Projects
  listProjects(userId: string): Promise<ProjectSummary[]>;
  getProjectById(userId: string, projectId: string): Promise<Project | null>;
  getProjectByIdInternal(projectId: string): Promise<Project | null>;
  createProject(
    userId: string,
    input: Partial<Project> & { title: string }
  ): Promise<Project>;
  updateProject(
    userId: string,
    projectId: string,
    patch: Partial<Project> & { expectedSyncVersion?: number }
  ): Promise<Project | null>;
  updateProjectInternal(projectId: string, patch: Partial<Project>): Promise<Project | null>;
  deleteProject(userId: string, projectId: string): Promise<boolean>;

  // Media Assets
  listMediaAssets(userId: string, projectId?: string): Promise<MediaAsset[]>;
  createMediaAsset(
    userId: string,
    input: Omit<MediaAsset, 'id' | 'userId' | 'createdAt'>
  ): Promise<MediaAsset>;
  deleteMediaAsset(userId: string, assetId: string): Promise<boolean>;

  // Jobs
  createJob(
    input: Omit<JobRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<JobRecord>;
  getJobById(jobId: string): Promise<JobRecord | null>;
  listProjectJobs(userId: string, projectId: string): Promise<JobRecord[]>;
  updateJob(jobId: string, patch: Partial<JobRecord>): Promise<JobRecord | null>;
}

function toProjectSummary(project: Project): ProjectSummary {
  const durationSec =
    project.timeline.durationSec > 0
      ? project.timeline.durationSec
      : calculateTimelineDuration(project.timeline.tracks) ||
        project.scenes.reduce(
          (sum, s) => sum + (s.lockedDurationSec ?? s.estimatedDurationSec ?? 0),
          0
        );

  return {
    id: project.id,
    title: project.title,
    status: project.status,
    aspectRatio: project.aspectRatio,
    fps: project.fps,
    resolution: project.resolution,
    durationSec: Math.round(durationSec * 10) / 10,
    sceneCount: project.scenes.length,
    thumbnailUrl: project.thumbnailUrl ?? project.scenes[0]?.thumbnailUrl,
    syncVersion: project.syncVersion,
    updatedAt: project.updatedAt,
  };
}

function defaultProjectFields(
  userId: string,
  input: Partial<Project> & { title: string }
): Omit<Project, 'id' | 'createdAt' | 'updatedAt'> {
  const timeline = input.timeline ?? createDefaultTimelineState();
  return {
    userId,
    title: input.title.trim(),
    description: input.description,
    status: input.status ?? 'draft',
    aspectRatio: input.aspectRatio ?? '16:9',
    fps: input.fps ?? 30,
    resolution: input.resolution ?? '1080p',
    thumbnailUrl: input.thumbnailUrl,
    brandKitId: input.brandKitId,
    templateId: input.templateId,
    scriptConfig: {
      rawScript: input.scriptConfig?.rawScript ?? '',
      scriptLanguage: input.scriptConfig?.scriptLanguage ?? 'en',
      voiceoverLanguage: input.scriptConfig?.voiceoverLanguage ?? 'en',
      voiceoverAccent: input.scriptConfig?.voiceoverAccent,
      subtitleLanguage: input.scriptConfig?.subtitleLanguage ?? 'en',
      targetWordsPerMinute: input.scriptConfig?.targetWordsPerMinute ?? DEFAULT_WORDS_PER_MINUTE,
      targetDurationSec: Math.min(
        MAX_VIDEO_DURATION_SEC,
        input.scriptConfig?.targetDurationSec ?? 600
      ),
      autoRemoveFillers: input.scriptConfig?.autoRemoveFillers ?? true,
      autoTrimSilenceMs: input.scriptConfig?.autoTrimSilenceMs ?? 750,
      bilingualSubtitles: input.scriptConfig?.bilingualSubtitles ?? false,
    },
    scenes: input.scenes ?? [],
    worldSettings: input.worldSettings ?? [],
    transcript: input.transcript ?? [],
    chapters: input.chapters ?? [],
    timeline,
    exportConfig: {
      resolution: input.exportConfig?.resolution ?? input.resolution ?? '1080p',
      fps: input.exportConfig?.fps ?? input.fps ?? 30,
      format: input.exportConfig?.format ?? 'mp4',
      codec: input.exportConfig?.codec ?? 'h264',
      videoBitrateKbps: input.exportConfig?.videoBitrateKbps ?? 12000,
      audioBitrateKbps: input.exportConfig?.audioBitrateKbps ?? 192,
      normalizeLoudnessLufs: input.exportConfig?.normalizeLoudnessLufs ?? -14,
      captionMode: input.exportConfig?.captionMode ?? 'burn_in',
      subtitleLanguage:
        input.exportConfig?.subtitleLanguage ?? input.scriptConfig?.subtitleLanguage ?? 'en',
      includeChapters: input.exportConfig?.includeChapters ?? true,
      includeWatermark: input.exportConfig?.includeWatermark ?? false,
    },
    syncVersion: 1,
    lastEditedByDevice: input.lastEditedByDevice ?? 'web',
  };
}

/**
 * Full MongoDB + Mongoose DataStore used whenever MONGODB_URI is connected.
 */
class MongooseDataStore implements DataStore {
  public readonly mode = 'mongodb' as const;

  private validId(id: string): boolean {
    return mongoose.Types.ObjectId.isValid(id);
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() }).select(
      '+passwordHash'
    );
    if (!doc) return null;
    const passwordHash = doc.passwordHash;
    const user = doc.toJSON() as unknown as User;
    return { user, passwordHash };
  }

  async findUserByPhone(phoneNumber: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ phoneNumber: phoneNumber.trim() }).select(
      '+passwordHash'
    );
    if (!doc) return null;
    return { user: doc.toJSON() as unknown as User, passwordHash: doc.passwordHash };
  }

  async findUserByProvider(
    provider: AuthProvider,
    accountId: string
  ): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({
      authProvider: provider,
      providerAccountId: accountId.trim(),
    }).select('+passwordHash');
    if (!doc) return null;
    return { user: doc.toJSON() as unknown as User, passwordHash: doc.passwordHash };
  }

  async findUserById(userId: string): Promise<User | null> {
    if (!this.validId(userId)) return null;
    const doc = await UserModel.findById(userId);
    return doc ? (doc.toJSON() as unknown as User) : null;
  }

  async createUser(input: CreateUserInput): Promise<User> {
    const doc = await UserModel.create({
      name: input.name.trim(),
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      country: input.country?.trim(),
      birthMonth: input.birthMonth,
      birthYear: input.birthYear,
      emailVerified: input.emailVerified ?? false,
      phoneVerified: input.phoneVerified ?? false,
      email: input.email ? input.email.toLowerCase().trim() : undefined,
      phoneNumber: input.phoneNumber ? input.phoneNumber.trim() : undefined,
      telegramUsername: input.telegramUsername?.trim(),
      authProvider: input.authProvider ?? 'email',
      providerAccountId: input.providerAccountId?.trim(),
      avatarUrl: input.avatarUrl,
      passwordHash: input.passwordHash,
    });
    return doc.toJSON() as unknown as User;
  }

  async updateUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<User> {
    const doc = await UserModel.findById(userId);
    if (!doc) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    doc.preferences = { ...doc.preferences, ...prefs };
    await doc.save();
    return doc.toJSON() as unknown as User;
  }

  async listBrandKits(userId: string): Promise<BrandKit[]> {
    const docs = await BrandKitModel.find({ userId }).sort({ updatedAt: -1 });
    return docs.map((d) => d.toJSON() as unknown as BrandKit);
  }

  async createBrandKit(
    userId: string,
    input: Partial<BrandKit> & { name: string }
  ): Promise<BrandKit> {
    const doc = await BrandKitModel.create({ ...input, userId });
    return doc.toJSON() as unknown as BrandKit;
  }

  async updateBrandKit(
    userId: string,
    brandKitId: string,
    patch: Partial<BrandKit>
  ): Promise<BrandKit | null> {
    if (!this.validId(brandKitId)) return null;
    const doc = await BrandKitModel.findOneAndUpdate(
      { _id: brandKitId, userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    return doc ? (doc.toJSON() as unknown as BrandKit) : null;
  }

  async deleteBrandKit(userId: string, brandKitId: string): Promise<boolean> {
    if (!this.validId(brandKitId)) return false;
    const res = await BrandKitModel.deleteOne({ _id: brandKitId, userId });
    return res.deletedCount > 0;
  }

  async listCharacters(userId: string): Promise<Character[]> {
    const docs = await CharacterModel.find({ userId }).sort({ updatedAt: -1 });
    return docs.map((d) => d.toJSON() as unknown as Character);
  }

  async findCharactersByHandles(userId: string, handles: string[]): Promise<Character[]> {
    if (handles.length === 0) return [];
    const normalized = handles.map((h) => normalizeCharacterHandle(h).toLowerCase());
    const docs = await CharacterModel.find({ userId, handleLower: { $in: normalized } });
    return docs.map((d) => d.toJSON() as unknown as Character);
  }

  async createCharacter(
    userId: string,
    input: Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Character> {
    const doc = await CharacterModel.create({ ...input, userId });
    return doc.toJSON() as unknown as Character;
  }

  async updateCharacter(
    userId: string,
    characterId: string,
    patch: Partial<Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<Character | null> {
    if (!this.validId(characterId)) return null;
    const doc = await CharacterModel.findOne({ _id: characterId, userId });
    if (!doc) return null;
    Object.assign(doc, patch);
    await doc.save();
    return doc.toJSON() as unknown as Character;
  }

  async deleteCharacter(userId: string, characterId: string): Promise<boolean> {
    if (!this.validId(characterId)) return false;
    const res = await CharacterModel.deleteOne({ _id: characterId, userId });
    return res.deletedCount > 0;
  }

  async listProjects(userId: string): Promise<ProjectSummary[]> {
    const docs = await ProjectModel.find({ userId }).sort({ updatedAt: -1 });
    return docs.map((d) => toProjectSummary(d.toJSON() as unknown as Project));
  }

  async getProjectById(userId: string, projectId: string): Promise<Project | null> {
    if (!this.validId(projectId)) return null;
    const doc = await ProjectModel.findOne({ _id: projectId, userId });
    return doc ? (doc.toJSON() as unknown as Project) : null;
  }

  async getProjectByIdInternal(projectId: string): Promise<Project | null> {
    if (!this.validId(projectId)) return null;
    const doc = await ProjectModel.findById(projectId);
    return doc ? (doc.toJSON() as unknown as Project) : null;
  }

  async createProject(
    userId: string,
    input: Partial<Project> & { title: string }
  ): Promise<Project> {
    const defaults = defaultProjectFields(userId, input);
    const doc = await ProjectModel.create({ ...defaults, userId });
    return doc.toJSON() as unknown as Project;
  }

  async updateProject(
    userId: string,
    projectId: string,
    patch: Partial<Project> & { expectedSyncVersion?: number }
  ): Promise<Project | null> {
    if (!this.validId(projectId)) return null;
    const doc = await ProjectModel.findOne({ _id: projectId, userId });
    if (!doc) return null;

    if (
      patch.expectedSyncVersion !== undefined &&
      doc.syncVersion !== patch.expectedSyncVersion
    ) {
      throw new AppError(
        `Sync version conflict: server is at v${doc.syncVersion}, client sent v${patch.expectedSyncVersion}.`,
        409,
        'SYNC_CONFLICT',
        { serverSyncVersion: doc.syncVersion }
      );
    }

    const { expectedSyncVersion: _ignore, id: _id, userId: _uid, ...cleanPatch } = patch;
    Object.assign(doc, cleanPatch);
    if (cleanPatch.timeline) {
      doc.timeline.durationSec = calculateTimelineDuration(doc.timeline.tracks);
    }
    doc.syncVersion += 1;
    await doc.save();
    return doc.toJSON() as unknown as Project;
  }

  async updateProjectInternal(projectId: string, patch: Partial<Project>): Promise<Project | null> {
    if (!this.validId(projectId)) return null;
    const doc = await ProjectModel.findById(projectId);
    if (!doc) return null;
    const { id: _id, userId: _uid, ...cleanPatch } = patch;
    Object.assign(doc, cleanPatch);
    if (cleanPatch.timeline) {
      doc.timeline.durationSec = calculateTimelineDuration(doc.timeline.tracks);
    }
    doc.syncVersion += 1;
    await doc.save();
    return doc.toJSON() as unknown as Project;
  }

  async deleteProject(userId: string, projectId: string): Promise<boolean> {
    if (!this.validId(projectId)) return false;
    const res = await ProjectModel.deleteOne({ _id: projectId, userId });
    return res.deletedCount > 0;
  }

  async listMediaAssets(userId: string, projectId?: string): Promise<MediaAsset[]> {
    const query: Record<string, unknown> = { userId };
    if (projectId && this.validId(projectId)) {
      query.projectId = projectId;
    }
    const docs = await MediaAssetModel.find(query).sort({ createdAt: -1 });
    return docs.map((d) => d.toJSON() as unknown as MediaAsset);
  }

  async createMediaAsset(
    userId: string,
    input: Omit<MediaAsset, 'id' | 'userId' | 'createdAt'>
  ): Promise<MediaAsset> {
    const doc = await MediaAssetModel.create({ ...input, userId });
    return doc.toJSON() as unknown as MediaAsset;
  }

  async deleteMediaAsset(userId: string, assetId: string): Promise<boolean> {
    if (!this.validId(assetId)) return false;
    const res = await MediaAssetModel.deleteOne({ _id: assetId, userId });
    return res.deletedCount > 0;
  }

  async createJob(input: Omit<JobRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<JobRecord> {
    const doc = await JobModel.create(input);
    return doc.toJSON() as unknown as JobRecord;
  }

  async getJobById(jobId: string): Promise<JobRecord | null> {
    if (!this.validId(jobId)) return null;
    const doc = await JobModel.findById(jobId);
    return doc ? (doc.toJSON() as unknown as JobRecord) : null;
  }

  async listProjectJobs(userId: string, projectId: string): Promise<JobRecord[]> {
    if (!this.validId(projectId)) return [];
    const docs = await JobModel.find({ userId, projectId }).sort({ createdAt: -1 }).limit(50);
    return docs.map((d) => d.toJSON() as unknown as JobRecord);
  }

  async updateJob(jobId: string, patch: Partial<JobRecord>): Promise<JobRecord | null> {
    if (!this.validId(jobId)) return null;
    const doc = await JobModel.findByIdAndUpdate(jobId, { $set: patch }, { new: true });
    return doc ? (doc.toJSON() as unknown as JobRecord) : null;
  }
}

/**
 * Automatic in-memory fallback store for zero-friction local dev & tests when mongod is offline.
 * Preserves exact Mongoose ObjectId formatting and validation semantics.
 */
export class InMemoryDataStore implements DataStore {
  public readonly mode = 'memory' as const;

  private readonly users = new Map<string, StoredUserRecord>();
  private readonly brandKits = new Map<string, BrandKit>();
  private readonly characters = new Map<string, Character>();
  private readonly projects = new Map<string, Project>();
  private readonly mediaAssets = new Map<string, MediaAsset>();
  private readonly jobs = new Map<string, JobRecord>();

  private nextId(): string {
    return new mongoose.Types.ObjectId().toHexString();
  }

  private now(): string {
    return new Date().toISOString();
  }

  private clone<T>(value: T): T {
    return structuredClone(value);
  }

  clear(): void {
    this.users.clear();
    this.brandKits.clear();
    this.characters.clear();
    this.projects.clear();
    this.mediaAssets.clear();
    this.jobs.clear();
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const target = email.toLowerCase().trim();
    for (const record of this.users.values()) {
      if (record.user.email === target) {
        return this.clone(record);
      }
    }
    return null;
  }

  async findUserByPhone(phoneNumber: string): Promise<StoredUserRecord | null> {
    const target = phoneNumber.trim();
    for (const record of this.users.values()) {
      if (record.user.phoneNumber === target) {
        return this.clone(record);
      }
    }
    return null;
  }

  async findUserByProvider(
    provider: AuthProvider,
    accountId: string
  ): Promise<StoredUserRecord | null> {
    const target = accountId.trim();
    for (const record of this.users.values()) {
      if (
        record.user.authProvider === provider &&
        (record.user.email === target ||
          record.user.telegramUsername === target ||
          record.user.phoneNumber === target ||
          record.user.id === target)
      ) {
        return this.clone(record);
      }
    }
    return null;
  }

  async findUserById(userId: string): Promise<User | null> {
    const record = this.users.get(userId);
    return record ? this.clone(record.user) : null;
  }

  async createUser(input: CreateUserInput): Promise<User> {
    if (input.email) {
      const normalizedEmail = input.email.toLowerCase().trim();
      const existing = await this.findUserByEmail(normalizedEmail);
      if (existing) {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
      }
    }
    if (input.phoneNumber) {
      const existingPhone = await this.findUserByPhone(input.phoneNumber);
      if (existingPhone) {
        throw new AppError(
          'An account with this mobile number already exists.',
          409,
          'PHONE_EXISTS'
        );
      }
    }

    const now = this.now();
    const user: User = {
      id: this.nextId(),
      email: input.email ? input.email.toLowerCase().trim() : undefined,
      phoneNumber: input.phoneNumber ? input.phoneNumber.trim() : undefined,
      telegramUsername: input.telegramUsername?.trim(),
      authProvider: input.authProvider ?? 'email',
      name: input.name.trim(),
      firstName: input.firstName?.trim(),
      lastName: input.lastName?.trim(),
      country: input.country?.trim(),
      birthMonth: input.birthMonth,
      birthYear: input.birthYear,
      emailVerified: input.emailVerified ?? false,
      phoneVerified: input.phoneVerified ?? false,
      avatarUrl: input.avatarUrl,
      role: 'creator',
      preferences: {
        theme: 'dark',
        defaultFps: 30,
        defaultLanguage: 'en',
        showSafeZones: true,
        snapToGrid: true,
        autoSaveIntervalSec: 15,
        hasCompletedGuide: false,
      },
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, { user, passwordHash: input.passwordHash });
    return this.clone(user);
  }

  async updateUserPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<User> {
    const record = this.users.get(userId);
    if (!record) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    record.user.preferences = { ...record.user.preferences, ...prefs };
    record.user.updatedAt = this.now();
    return this.clone(record.user);
  }

  async listBrandKits(userId: string): Promise<BrandKit[]> {
    return Array.from(this.brandKits.values())
      .filter((k) => k.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((k) => this.clone(k));
  }

  async createBrandKit(
    userId: string,
    input: Partial<BrandKit> & { name: string }
  ): Promise<BrandKit> {
    const now = this.now();
    const kit: BrandKit = {
      id: this.nextId(),
      userId,
      name: input.name.trim(),
      primaryColor: input.primaryColor ?? '#2563EB',
      secondaryColor: input.secondaryColor ?? '#0D9488',
      backgroundColor: input.backgroundColor ?? '#121214',
      textColor: input.textColor ?? '#F4F4F5',
      headingFont: input.headingFont ?? 'Inter',
      bodyFont: input.bodyFont ?? 'Inter',
      logoUrl: input.logoUrl,
      watermarkOpacity: input.watermarkOpacity ?? 0.75,
      watermarkPosition: input.watermarkPosition ?? 'bottom_right',
      defaultCaptionStyle: input.defaultCaptionStyle ?? 'minimal_studio',
      createdAt: now,
      updatedAt: now,
    };
    this.brandKits.set(kit.id, kit);
    return this.clone(kit);
  }

  async updateBrandKit(
    userId: string,
    brandKitId: string,
    patch: Partial<BrandKit>
  ): Promise<BrandKit | null> {
    const existing = this.brandKits.get(brandKitId);
    if (!existing || existing.userId !== userId) return null;
    const updated: BrandKit = {
      ...existing,
      ...patch,
      id: existing.id,
      userId: existing.userId,
      updatedAt: this.now(),
    };
    this.brandKits.set(brandKitId, updated);
    return this.clone(updated);
  }

  async deleteBrandKit(userId: string, brandKitId: string): Promise<boolean> {
    const existing = this.brandKits.get(brandKitId);
    if (!existing || existing.userId !== userId) return false;
    return this.brandKits.delete(brandKitId);
  }

  async listCharacters(userId: string): Promise<Character[]> {
    return Array.from(this.characters.values())
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((c) => this.clone(c));
  }

  async findCharactersByHandles(userId: string, handles: string[]): Promise<Character[]> {
    const wanted = new Set(handles.map((h) => normalizeCharacterHandle(h).toLowerCase()));
    return Array.from(this.characters.values())
      .filter((c) => c.userId === userId && wanted.has(c.handle.toLowerCase()))
      .map((c) => this.clone(c));
  }

  async createCharacter(
    userId: string,
    input: Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Character> {
    const handle = normalizeCharacterHandle(input.handle || input.name);
    const duplicate = Array.from(this.characters.values()).find(
      (c) => c.userId === userId && c.handle.toLowerCase() === handle.toLowerCase()
    );
    if (duplicate) {
      throw new AppError(
        `Character handle @${handle} already exists in your library.`,
        409,
        'CHARACTER_HANDLE_EXISTS'
      );
    }

    const now = this.now();
    const character: Character = {
      id: this.nextId(),
      userId,
      name: input.name.trim(),
      handle,
      descriptionPrompt: input.descriptionPrompt.trim(),
      wardrobePrompt: input.wardrobePrompt,
      stylePrompt: input.stylePrompt,
      negativePrompt: input.negativePrompt,
      visualSeed: input.visualSeed ?? Math.floor(100000 + Math.random() * 899999),
      referenceImageUrl: input.referenceImageUrl,
      referenceImages: input.referenceImages ?? [],
      voiceId: input.voiceId || 'fl_en_us_alex',
      voiceLanguage: input.voiceLanguage || 'en',
      voiceAccent: input.voiceAccent,
      voiceSpeed: input.voiceSpeed ?? 1.0,
      voicePitch: input.voicePitch ?? 0,
      tags: input.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };
    this.characters.set(character.id, character);
    return this.clone(character);
  }

  async updateCharacter(
    userId: string,
    characterId: string,
    patch: Partial<Omit<Character, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<Character | null> {
    const existing = this.characters.get(characterId);
    if (!existing || existing.userId !== userId) return null;

    const nextHandle = patch.handle
      ? normalizeCharacterHandle(patch.handle)
      : existing.handle;
    const conflict = Array.from(this.characters.values()).find(
      (c) =>
        c.userId === userId &&
        c.id !== characterId &&
        c.handle.toLowerCase() === nextHandle.toLowerCase()
    );
    if (conflict) {
      throw new AppError(`Character handle @${nextHandle} is already taken.`, 409, 'HANDLE_TAKEN');
    }

    const updated: Character = {
      ...existing,
      ...patch,
      handle: nextHandle,
      id: existing.id,
      userId: existing.userId,
      updatedAt: this.now(),
    };
    this.characters.set(characterId, updated);
    return this.clone(updated);
  }

  async deleteCharacter(userId: string, characterId: string): Promise<boolean> {
    const existing = this.characters.get(characterId);
    if (!existing || existing.userId !== userId) return false;
    return this.characters.delete(characterId);
  }

  async listProjects(userId: string): Promise<ProjectSummary[]> {
    return Array.from(this.projects.values())
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((p) => toProjectSummary(p));
  }

  async getProjectById(userId: string, projectId: string): Promise<Project | null> {
    const project = this.projects.get(projectId);
    if (!project || project.userId !== userId) return null;
    return this.clone(project);
  }

  async getProjectByIdInternal(projectId: string): Promise<Project | null> {
    const project = this.projects.get(projectId);
    return project ? this.clone(project) : null;
  }

  async createProject(
    userId: string,
    input: Partial<Project> & { title: string }
  ): Promise<Project> {
    const now = this.now();
    const project: Project = {
      id: this.nextId(),
      ...defaultProjectFields(userId, input),
      createdAt: now,
      updatedAt: now,
    };
    this.projects.set(project.id, project);
    return this.clone(project);
  }

  async updateProject(
    userId: string,
    projectId: string,
    patch: Partial<Project> & { expectedSyncVersion?: number }
  ): Promise<Project | null> {
    const existing = this.projects.get(projectId);
    if (!existing || existing.userId !== userId) return null;

    if (
      patch.expectedSyncVersion !== undefined &&
      existing.syncVersion !== patch.expectedSyncVersion
    ) {
      throw new AppError(
        `Sync version conflict: server is at v${existing.syncVersion}, client sent v${patch.expectedSyncVersion}.`,
        409,
        'SYNC_CONFLICT',
        { serverSyncVersion: existing.syncVersion }
      );
    }

    const { expectedSyncVersion: _ignore, id: _id, userId: _uid, ...cleanPatch } = patch;
    const updated: Project = {
      ...existing,
      ...cleanPatch,
      scriptConfig: cleanPatch.scriptConfig
        ? { ...existing.scriptConfig, ...cleanPatch.scriptConfig }
        : existing.scriptConfig,
      exportConfig: cleanPatch.exportConfig
        ? { ...existing.exportConfig, ...cleanPatch.exportConfig }
        : existing.exportConfig,
      timeline: cleanPatch.timeline
        ? {
            ...cleanPatch.timeline,
            durationSec: calculateTimelineDuration(cleanPatch.timeline.tracks),
          }
        : existing.timeline,
      syncVersion: existing.syncVersion + 1,
      updatedAt: this.now(),
    };

    this.projects.set(projectId, updated);
    return this.clone(updated);
  }

  async updateProjectInternal(projectId: string, patch: Partial<Project>): Promise<Project | null> {
    const existing = this.projects.get(projectId);
    if (!existing) return null;
    const { id: _id, userId: _uid, ...cleanPatch } = patch;
    const updated: Project = {
      ...existing,
      ...cleanPatch,
      timeline: cleanPatch.timeline
        ? {
            ...cleanPatch.timeline,
            durationSec: calculateTimelineDuration(cleanPatch.timeline.tracks),
          }
        : existing.timeline,
      syncVersion: existing.syncVersion + 1,
      updatedAt: this.now(),
    };
    this.projects.set(projectId, updated);
    return this.clone(updated);
  }

  async deleteProject(userId: string, projectId: string): Promise<boolean> {
    const existing = this.projects.get(projectId);
    if (!existing || existing.userId !== userId) return false;
    return this.projects.delete(projectId);
  }

  async listMediaAssets(userId: string, projectId?: string): Promise<MediaAsset[]> {
    return Array.from(this.mediaAssets.values())
      .filter((a) => a.userId === userId && (!projectId || a.projectId === projectId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => this.clone(a));
  }

  async createMediaAsset(
    userId: string,
    input: Omit<MediaAsset, 'id' | 'userId' | 'createdAt'>
  ): Promise<MediaAsset> {
    const asset: MediaAsset = {
      ...input,
      id: this.nextId(),
      userId,
      createdAt: this.now(),
    };
    this.mediaAssets.set(asset.id, asset);
    return this.clone(asset);
  }

  async deleteMediaAsset(userId: string, assetId: string): Promise<boolean> {
    const existing = this.mediaAssets.get(assetId);
    if (!existing || existing.userId !== userId) return false;
    return this.mediaAssets.delete(assetId);
  }

  async createJob(input: Omit<JobRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<JobRecord> {
    const now = this.now();
    const job: JobRecord = {
      ...input,
      id: this.nextId(),
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.set(job.id, job);
    return this.clone(job);
  }

  async getJobById(jobId: string): Promise<JobRecord | null> {
    const job = this.jobs.get(jobId);
    return job ? this.clone(job) : null;
  }

  async listProjectJobs(userId: string, projectId: string): Promise<JobRecord[]> {
    return Array.from(this.jobs.values())
      .filter((j) => j.userId === userId && j.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50)
      .map((j) => this.clone(j));
  }

  async updateJob(jobId: string, patch: Partial<JobRecord>): Promise<JobRecord | null> {
    const existing = this.jobs.get(jobId);
    if (!existing) return null;
    const updated: JobRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: this.now(),
    };
    this.jobs.set(jobId, updated);
    return this.clone(updated);
  }
}

const mongoStore = new MongooseDataStore();
export const memoryStore = new InMemoryDataStore();

let activeStore: DataStore = memoryStore;

export function configureDataStore(forceMemory = false): DataStore {
  if (!forceMemory && isDatabaseConnected()) {
    activeStore = mongoStore;
  } else {
    activeStore = memoryStore;
  }
  return activeStore;
}

export function getStore(): DataStore {
  return activeStore;
}

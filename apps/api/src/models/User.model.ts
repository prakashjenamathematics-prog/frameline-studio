import type { AuthProvider, FrameRate, LanguageCode, ThemeMode } from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, model } from 'mongoose';

export interface IUser {
  email?: string;
  phoneNumber?: string;
  telegramUsername?: string;
  authProvider: AuthProvider;
  providerAccountId?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  birthMonth?: number;
  birthYear?: number;
  emailVerified: boolean;
  phoneVerified: boolean;
  passwordHash?: string;
  avatarUrl?: string;
  role: 'creator' | 'editor' | 'admin';
  preferences: {
    theme: ThemeMode;
    defaultFps: FrameRate;
    defaultLanguage: LanguageCode;
    showSafeZones: boolean;
    snapToGrid: boolean;
    autoSaveIntervalSec: number;
    hasCompletedGuide: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const userPreferencesSchema = new Schema(
  {
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    defaultFps: { type: Number, enum: [24, 25, 30, 60], default: 30 },
    defaultLanguage: { type: String, default: 'en' },
    showSafeZones: { type: Boolean, default: true },
    snapToGrid: { type: Boolean, default: true },
    autoSaveIntervalSec: { type: Number, min: 5, max: 300, default: 15 },
    hasCompletedGuide: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phoneNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true,
    },
    telegramUsername: {
      type: String,
      trim: true,
    },
    authProvider: {
      type: String,
      enum: ['email', 'phone', 'google', 'facebook', 'telegram', 'apple'],
      default: 'email',
    },
    providerAccountId: {
      type: String,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    firstName: { type: String, trim: true, maxlength: 40 },
    lastName: { type: String, trim: true, maxlength: 40 },
    country: { type: String, trim: true, maxlength: 60 },
    birthMonth: { type: Number, min: 1, max: 12 },
    birthYear: { type: Number, min: 1900, max: 2025 },
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    passwordHash: {
      type: String,
      select: false,
    },
    avatarUrl: { type: String, trim: true },
    role: {
      type: String,
      enum: ['creator', 'editor', 'admin'],
      default: 'creator',
    },
    preferences: {
      type: userPreferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const UserModel = (mongoose.models.User as mongoose.Model<IUser>) || model<IUser>('User', userSchema);

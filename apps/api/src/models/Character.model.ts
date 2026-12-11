import type { CharacterReferenceImage, LanguageCode } from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, Types, model } from 'mongoose';

export interface ICharacter {
  userId: Types.ObjectId;
  name: string;
  /** Clean @mention handle without leading '@' (e.g. "Aarav") */
  handle: string;
  /** Lowercased index copy for case-insensitive uniqueness per user */
  handleLower: string;
  descriptionPrompt: string;
  wardrobePrompt?: string;
  stylePrompt?: string;
  negativePrompt?: string;
  visualSeed: number;
  referenceImageUrl?: string;
  referenceImages: CharacterReferenceImage[];
  voiceId: string;
  voiceLanguage: LanguageCode;
  voiceAccent?: string;
  voiceSpeed: number;
  voicePitch: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export type CharacterDocument = HydratedDocument<ICharacter>;

const referenceImageSchema = new Schema<CharacterReferenceImage>(
  {
    url: { type: String, required: true, trim: true },
    angle: {
      type: String,
      enum: ['front', 'profile', 'three_quarter', 'full_body', 'expression'],
      default: 'front',
    },
    caption: { type: String, trim: true, maxlength: 160 },
  },
  { _id: false }
);

export function normalizeCharacterHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || 'Character';
}

const characterSchema = new Schema<ICharacter>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    handle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32,
      set: (value: string) => normalizeCharacterHandle(value),
      default: function defaultHandle(this: ICharacter) {
        return normalizeCharacterHandle(this.name || '');
      },
    },
    handleLower: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      default: function defaultHandleLower(this: ICharacter) {
        return normalizeCharacterHandle(this.handle || this.name || '').toLowerCase();
      },
    },
    descriptionPrompt: { type: String, required: true, trim: true, maxlength: 2000 },
    wardrobePrompt: { type: String, trim: true, maxlength: 800 },
    stylePrompt: { type: String, trim: true, maxlength: 800 },
    negativePrompt: { type: String, trim: true, maxlength: 800 },
    visualSeed: {
      type: Number,
      default: () => Math.floor(100000 + Math.random() * 899999),
      min: 0,
      max: 2147483647,
    },
    referenceImageUrl: { type: String, trim: true },
    referenceImages: { type: [referenceImageSchema], default: [] },
    voiceId: { type: String, required: true, default: 'fl_en_us_alex' },
    voiceLanguage: { type: String, required: true, default: 'en' },
    voiceAccent: { type: String, trim: true },
    voiceSpeed: { type: Number, min: 0.5, max: 2.0, default: 1.0 },
    voicePitch: { type: Number, min: -12, max: 12, default: 0 },
    tags: { type: [String], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret._id;
        delete ret.__v;
        delete ret.handleLower;
        return ret;
      },
    },
  }
);

characterSchema.pre('validate', function normalizeHandleHook(next) {
  const rawHandle = this.handle || this.name;
  this.handle = normalizeCharacterHandle(rawHandle);
  this.handleLower = this.handle.toLowerCase();
  next();
});

characterSchema.index({ userId: 1, handleLower: 1 }, { unique: true });

export const CharacterModel =
  (mongoose.models.Character as mongoose.Model<ICharacter>) ||
  model<ICharacter>('Character', characterSchema);

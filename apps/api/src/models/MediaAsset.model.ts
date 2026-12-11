import type { MediaAssetType } from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, Types, model } from 'mongoose';

export interface IMediaAsset {
  userId: Types.ObjectId;
  projectId?: Types.ObjectId;
  type: MediaAssetType;
  name: string;
  url: string;
  thumbnailUrl?: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  waveformPeaks?: number[];
  beatMarkers?: number[];
  source: 'upload' | 'ai_generated' | 'stock' | 'brand_kit';
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export type MediaAssetDocument = HydratedDocument<IMediaAsset>;

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    type: {
      type: String,
      enum: ['video', 'image', 'audio', 'lut', 'font'],
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    url: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    durationSec: { type: Number, min: 0 },
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    waveformPeaks: { type: [Number], default: undefined },
    beatMarkers: { type: [Number], default: undefined },
    source: {
      type: String,
      enum: ['upload', 'ai_generated', 'stock', 'brand_kit'],
      default: 'upload',
    },
    tags: { type: [String], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        if (ret.projectId) ret.projectId = String(ret.projectId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

mediaAssetSchema.index({ userId: 1, projectId: 1, createdAt: -1 });

export const MediaAssetModel =
  (mongoose.models.MediaAsset as mongoose.Model<IMediaAsset>) ||
  model<IMediaAsset>('MediaAsset', mediaAssetSchema);

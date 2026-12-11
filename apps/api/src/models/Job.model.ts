import type { JobStatus, JobType } from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, Types, model } from 'mongoose';

export interface IJob {
  userId: Types.ObjectId;
  projectId: Types.ObjectId;
  sceneId?: string;
  type: JobType;
  status: JobStatus;
  progress: number;
  stageLabel: string;
  provider: string;
  payload: Record<string, unknown>;
  result?: {
    outputUrl?: string;
    subtitleUrl?: string;
    thumbnailUrl?: string;
    durationSec?: number;
    fileSizeBytes?: number;
    metadata?: Record<string, unknown>;
  };
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type JobDocument = HydratedDocument<IJob>;

const jobSchema = new Schema<IJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    sceneId: { type: String },
    type: {
      type: String,
      enum: [
        'script_breakdown',
        'scene_video_generation',
        'scene_tts_generation',
        'auto_captions',
        'batch_scene_generation',
        'project_export',
      ],
      required: true,
    },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed', 'cancelled'],
      default: 'queued',
      index: true,
    },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    stageLabel: { type: String, default: 'Queued in studio pipeline' },
    provider: { type: String, default: 'mock' },
    payload: { type: Schema.Types.Mixed, default: {} },
    result: { type: Schema.Types.Mixed },
    errorMessage: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        ret.projectId = String(ret.projectId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

jobSchema.index({ projectId: 1, createdAt: -1 });

export const JobModel =
  (mongoose.models.Job as mongoose.Model<IJob>) || model<IJob>('Job', jobSchema);

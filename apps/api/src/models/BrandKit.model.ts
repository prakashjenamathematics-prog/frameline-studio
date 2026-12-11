import type { CaptionStyleId } from '@frameline/shared';
import mongoose, { type HydratedDocument, Schema, Types, model } from 'mongoose';

export interface IBrandKit {
  userId: Types.ObjectId;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  headingFont: string;
  bodyFont: string;
  logoUrl?: string;
  watermarkOpacity: number;
  watermarkPosition: 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right';
  defaultCaptionStyle: CaptionStyleId;
  createdAt: Date;
  updatedAt: Date;
}

export type BrandKitDocument = HydratedDocument<IBrandKit>;

const brandKitSchema = new Schema<IBrandKit>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    primaryColor: { type: String, default: '#2563EB' },
    secondaryColor: { type: String, default: '#0D9488' },
    backgroundColor: { type: String, default: '#121214' },
    textColor: { type: String, default: '#F4F4F5' },
    headingFont: { type: String, default: 'Inter' },
    bodyFont: { type: String, default: 'Inter' },
    logoUrl: { type: String, trim: true },
    watermarkOpacity: { type: Number, min: 0, max: 1, default: 0.75 },
    watermarkPosition: {
      type: String,
      enum: ['top_left', 'top_right', 'bottom_left', 'bottom_right'],
      default: 'bottom_right',
    },
    defaultCaptionStyle: {
      type: String,
      enum: [
        'minimal_studio',
        'karaoke_highlight',
        'broadcast_lower_third',
        'bold_pop',
        'clean_box',
        'subtitle_bar',
      ],
      default: 'minimal_studio',
    },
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
        return ret;
      },
    },
  }
);

export const BrandKitModel =
  (mongoose.models.BrandKit as mongoose.Model<IBrandKit>) ||
  model<IBrandKit>('BrandKit', brandKitSchema);

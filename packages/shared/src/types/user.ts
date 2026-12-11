import type { FrameRate, LanguageCode, ThemeMode } from './common';

export type CaptionStyleId =
  | 'minimal_studio'
  | 'karaoke_highlight'
  | 'broadcast_lower_third'
  | 'bold_pop'
  | 'clean_box'
  | 'subtitle_bar';

export type AuthProvider = 'email' | 'phone' | 'google' | 'facebook' | 'telegram' | 'apple';

export interface UserPreferences {
  theme: ThemeMode;
  defaultFps: FrameRate;
  defaultLanguage: LanguageCode;
  showSafeZones: boolean;
  snapToGrid: boolean;
  autoSaveIntervalSec: number;
  hasCompletedGuide: boolean;
}

export interface User {
  id: string;
  email?: string;
  phoneNumber?: string;
  telegramUsername?: string;
  authProvider: AuthProvider;
  name: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  birthMonth?: number;
  birthYear?: number;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  avatarUrl?: string;
  role: 'creator' | 'editor' | 'admin';
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface BrandKit {
  id: string;
  userId: string;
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
  createdAt: string;
  updatedAt: string;
}

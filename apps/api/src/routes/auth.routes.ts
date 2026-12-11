import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { requireAuth, signAuthToken } from '../middleware/auth.middleware';
import { AppError, asyncHandler } from '../middleware/error.middleware';
import { getStore } from '../repositories/store';

const router = Router();

interface OtpChallenge {
  phoneNumber: string;
  otpHash: string;
  expiresAtMs: number;
  attempts: number;
}

const otpChallenges = new Map<string, OtpChallenge>();

interface EmailChallenge {
  email: string;
  codeHash: string;
  expiresAtMs: number;
  attempts: number;
}

const emailChallenges = new Map<string, EmailChallenge>();

function normalizePhone(raw: string): string {
  const trimmed = raw.trim().replace(/[\s()-]/g, '');
  if (/^\d{10}$/.test(trimmed)) {
    return `+91${trimmed}`;
  }
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

/**
 * Provisions a clean, ready-to-edit starter workspace for every new user
 * (Brand Kit, sample Cast profiles, and an editable starter Project) so they can
 * explore all tools right away without hitting empty states.
 */
async function provisionStarterWorkspace(userId: string): Promise<void> {
  const store = getStore();
  const existingProjects = await store.listProjects(userId);
  if (existingProjects.length > 0) return;

  await store.createBrandKit(userId, {
    name: 'Personal Studio Kit',
    primaryColor: '#2563EB',
    secondaryColor: '#0D9488',
    backgroundColor: '#121214',
    textColor: '#F4F4F5',
    headingFont: 'Inter',
    bodyFont: 'Inter',
    defaultCaptionStyle: 'minimal_studio',
  });

  await store.createCharacter(userId, {
    name: 'Aarav Sen',
    handle: 'Aarav',
    descriptionPrompt:
      'Documentary host in charcoal jacket, short dark hair, natural outdoor daylight',
    wardrobePrompt: 'Charcoal field jacket over dark crew-neck tee',
    stylePrompt: '35mm natural film look',
    visualSeed: 482910,
    referenceImages: [],
    voiceId: 'fl_en_in_rohan',
    voiceLanguage: 'en',
    voiceAccent: 'en-IN-clear',
    voiceSpeed: 1.0,
    voicePitch: 0,
    tags: ['host'],
  });

  await store.createCharacter(userId, {
    name: 'Meera Das',
    handle: 'Meera',
    descriptionPrompt:
      'Field engineer in navy windbreaker, pulled-back hair, warm natural lighting',
    wardrobePrompt: 'Navy waterproof jacket, clean minimal watch',
    stylePrompt: '35mm documentary color palette',
    visualSeed: 731204,
    referenceImages: [],
    voiceId: 'fl_hi_in_ananya',
    voiceLanguage: 'hi',
    voiceAccent: 'hi-IN-standard',
    voiceSpeed: 1.0,
    voicePitch: 0,
    tags: ['speaker'],
  });

  await store.createProject(userId, {
    title: 'Coastal Field Notes — Starter Project',
    description: 'Editable multi-track video & photo project.',
    aspectRatio: '16:9',
    fps: 30,
    resolution: '1080p',
    templateId: 'tpl_yt_doc_20m',
    scriptConfig: {
      rawScript: [
        '# Chapter 1: Morning Arrival',
        '@Aarav walks along the harbor pier at sunrise as fishing boats return with the morning catch.',
        '# Chapter 2: Field Check',
        '@Meera checks the coastal sensor readings on her tablet and prepares the camera rig.',
      ].join('\n'),
      scriptLanguage: 'en',
      voiceoverLanguage: 'en',
      subtitleLanguage: 'hi',
      targetWordsPerMinute: 140,
      targetDurationSec: 600,
      autoRemoveFillers: true,
      autoTrimSilenceMs: 750,
      bilingualSubtitles: true,
    },
  });
}

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  firstName: z.string().trim().min(1).max(40).optional(),
  lastName: z.string().trim().min(1).max(40).optional(),
  email: z.string().trim().email('Provide a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  country: z.string().trim().max(60).optional(),
  birthMonth: z.number().int().min(1).max(12).optional(),
  birthYear: z.number().int().min(1900).max(2025).optional(),
  phoneNumber: z.string().trim().max(20).optional(),
  emailChallengeId: z.string().trim().optional(),
  emailCode: z.string().trim().optional(),
});

const requestEmailCodeSchema = z.object({
  email: z.string().trim().email('Provide a valid email address'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const requestOtpSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .min(8, 'Enter a valid mobile number')
    .max(20),
});

const verifyOtpSchema = z.object({
  phoneNumber: z.string().trim().min(8).max(20),
  challengeId: z.string().trim().min(6),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  name: z.string().trim().min(2).max(80).optional(),
});

const oauthSchema = z.object({
  provider: z.enum(['google', 'facebook', 'telegram', 'apple']),
  email: z.string().trim().email().optional(),
  phoneNumber: z.string().trim().optional(),
  telegramUsername: z.string().trim().optional(),
  name: z.string().trim().min(1, 'Account display name is required').max(80),
  providerAccountId: z.string().trim().optional(),
  avatarUrl: z.string().trim().url().optional(),
});

const preferencesSchema = z.object({
  theme: z.enum(['dark', 'light']).optional(),
  defaultFps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]).optional(),
  defaultLanguage: z.string().min(2).max(5).optional(),
  showSafeZones: z.boolean().optional(),
  snapToGrid: z.boolean().optional(),
  autoSaveIntervalSec: z.number().min(5).max(300).optional(),
  hasCompletedGuide: z.boolean().optional(),
});

router.post(
  '/lookup',
  asyncHandler(async (req, res) => {
    const raw = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    if (!raw) {
      throw new AppError('Enter an email address or mobile number.', 400, 'IDENTIFIER_REQUIRED');
    }
    const store = getStore();
    const isEmail = raw.includes('@');
    if (isEmail) {
      const existing = await store.findUserByEmail(raw);
      res.json({
        success: true,
        data: { kind: 'email', exists: Boolean(existing), identifier: raw.toLowerCase() },
      });
      return;
    }
    const normalized = normalizePhone(raw);
    const existing = await store.findUserByPhone(normalized);
    res.json({
      success: true,
      data: { kind: 'phone', exists: Boolean(existing), identifier: normalized },
    });
  })
);

router.post(
  '/email/request-code',
  asyncHandler(async (req, res) => {
    const body = requestEmailCodeSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();

    const existing = await getStore().findUserByEmail(email);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const challengeId = crypto.randomUUID();
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(`${challengeId}:${code}`).digest('hex');

    emailChallenges.set(challengeId, {
      email,
      codeHash,
      expiresAtMs: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    res.json({
      success: true,
      data: {
        challengeId,
        email,
        expiresInSec: 600,
        ...(env.nodeEnv !== 'production' ? { devCode: code } : {}),
      },
    });
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const store = getStore();
    const normalizedEmail = body.email.toLowerCase().trim();

    const existing = await store.findUserByEmail(normalizedEmail);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    let emailVerified = false;
    if (body.emailChallengeId) {
      const challenge = emailChallenges.get(body.emailChallengeId);
      if (!challenge || challenge.email !== normalizedEmail) {
        throw new AppError('Invalid or expired email verification code.', 400, 'EMAIL_CODE_INVALID');
      }
      if (Date.now() > challenge.expiresAtMs) {
        emailChallenges.delete(body.emailChallengeId);
        throw new AppError('Verification code expired. Request a new code.', 400, 'EMAIL_CODE_EXPIRED');
      }
      const expected = crypto
        .createHash('sha256')
        .update(`${body.emailChallengeId}:${body.emailCode ?? ''}`)
        .digest('hex');
      if (expected !== challenge.codeHash) {
        challenge.attempts += 1;
        throw new AppError('Incorrect 6-digit email verification code.', 401, 'EMAIL_CODE_MISMATCH');
      }
      emailChallenges.delete(body.emailChallengeId);
      emailVerified = true;
    }

    const resolvedName =
      body.name?.trim() ||
      [body.firstName?.trim(), body.lastName?.trim()].filter(Boolean).join(' ') ||
      normalizedEmail.split('@')[0] ||
      'Creator';

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await store.createUser({
      name: resolvedName,
      firstName: body.firstName,
      lastName: body.lastName,
      country: body.country,
      birthMonth: body.birthMonth,
      birthYear: body.birthYear,
      phoneNumber: body.phoneNumber ? normalizePhone(body.phoneNumber) : undefined,
      emailVerified,
      email: normalizedEmail,
      authProvider: 'email',
      passwordHash,
    });

    await provisionStarterWorkspace(user.id);

    const token = signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      data: { token, user },
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const store = getStore();

    const record = await store.findUserByEmail(body.email);
    if (!record || !record.passwordHash) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(body.password, record.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      userId: record.user.id,
      email: record.user.email,
      role: record.user.role,
    });

    res.json({
      success: true,
      data: { token, user: record.user },
    });
  })
);

/**
 * Mobile Number Sign-In: Step 1 — Generate 6-digit OTP challenge.
 */
router.post(
  '/phone/request-otp',
  asyncHandler(async (req, res) => {
    const body = requestOtpSchema.parse(req.body);
    const phoneNumber = normalizePhone(body.phoneNumber);
    const challengeId = crypto.randomUUID();
    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = crypto.createHash('sha256').update(`${challengeId}:${otp}`).digest('hex');

    otpChallenges.set(challengeId, {
      phoneNumber,
      otpHash,
      expiresAtMs: Date.now() + 5 * 60 * 1000,
      attempts: 0,
    });

    res.json({
      success: true,
      data: {
        challengeId,
        phoneNumber,
        expiresInSec: 300,
        // Surface OTP in non-production local environments when SMS gateway is not configured
        ...(env.nodeEnv !== 'production' ? { devOtp: otp } : {}),
      },
    });
  })
);

/**
 * Mobile Number Sign-In: Step 2 — Verify OTP & sign in or create account.
 */
router.post(
  '/phone/verify-otp',
  asyncHandler(async (req, res) => {
    const body = verifyOtpSchema.parse(req.body);
    const phoneNumber = normalizePhone(body.phoneNumber);
    const challenge = otpChallenges.get(body.challengeId);

    if (!challenge || challenge.phoneNumber !== phoneNumber) {
      throw new AppError('Invalid or expired OTP session. Request a new code.', 400, 'OTP_INVALID');
    }
    if (Date.now() > challenge.expiresAtMs) {
      otpChallenges.delete(body.challengeId);
      throw new AppError('Verification code expired. Request a new code.', 400, 'OTP_EXPIRED');
    }
    if (challenge.attempts >= 5) {
      otpChallenges.delete(body.challengeId);
      throw new AppError('Too many attempts. Request a new code.', 429, 'OTP_LOCKED');
    }

    const expectedHash = crypto
      .createHash('sha256')
      .update(`${body.challengeId}:${body.otp}`)
      .digest('hex');

    if (expectedHash !== challenge.otpHash) {
      challenge.attempts += 1;
      throw new AppError('Incorrect verification code.', 401, 'OTP_MISMATCH');
    }

    otpChallenges.delete(body.challengeId);

    const store = getStore();
    let existing = await store.findUserByPhone(phoneNumber);

    if (!existing) {
      const user = await store.createUser({
        name: body.name || `Creator ${phoneNumber.slice(-4)}`,
        phoneNumber,
        authProvider: 'phone',
        providerAccountId: phoneNumber,
      });
      await provisionStarterWorkspace(user.id);
      existing = { user };
    }

    const token = signAuthToken({
      userId: existing.user.id,
      phoneNumber: existing.user.phoneNumber,
      role: existing.user.role,
    });

    res.json({
      success: true,
      data: { token, user: existing.user },
    });
  })
);

/**
 * Social / Messenger Sign-In: Gmail (Google), Facebook, and Telegram.
 */
router.post(
  '/oauth',
  asyncHandler(async (req, res) => {
    const body = oauthSchema.parse(req.body);
    const store = getStore();

    const accountKey =
      body.providerAccountId ||
      body.email?.toLowerCase() ||
      body.telegramUsername?.replace(/^@/, '').toLowerCase() ||
      body.phoneNumber;

    if (!accountKey) {
      throw new AppError(
        `Provide an email, username, or account identifier for ${body.provider} sign-in.`,
        400,
        'OAUTH_IDENTIFIER_REQUIRED'
      );
    }

    let existing =
      (await store.findUserByProvider(body.provider, accountKey)) ??
      (body.email ? await store.findUserByEmail(body.email) : null);

    if (!existing) {
      const cleanTg = body.telegramUsername
        ? `@${body.telegramUsername.replace(/^@+/, '')}`
        : undefined;

      const user = await store.createUser({
        name: body.name,
        email: body.email,
        phoneNumber: body.phoneNumber ? normalizePhone(body.phoneNumber) : undefined,
        telegramUsername: cleanTg,
        authProvider: body.provider,
        providerAccountId: accountKey,
        avatarUrl: body.avatarUrl,
      });
      await provisionStarterWorkspace(user.id);
      existing = { user };
    }

    const token = signAuthToken({
      userId: existing.user.id,
      email: existing.user.email,
      phoneNumber: existing.user.phoneNumber,
      role: existing.user.role,
    });

    res.json({
      success: true,
      data: { token, user: existing.user },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const user = await store.findUserById(req.auth!.userId);
    if (!user) throw new AppError('User account no longer exists.', 404, 'USER_NOT_FOUND');
    res.json({ success: true, data: user });
  })
);

router.patch(
  '/preferences',
  requireAuth,
  asyncHandler(async (req, res) => {
    const patch = preferencesSchema.parse(req.body);
    const store = getStore();
    const user = await store.updateUserPreferences(req.auth!.userId, patch as never);
    res.json({ success: true, data: user });
  })
);

export default router;

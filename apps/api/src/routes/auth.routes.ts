import crypto from 'node:crypto';
import type { AuthProvider } from '@frameline/shared';
import bcrypt from 'bcryptjs';
import { type Request, Router } from 'express';
import jwt from 'jsonwebtoken';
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
  email: z.string().trim().min(3, 'Enter your email address or mobile number'),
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

function resolveRequestOrigin(req: Request): string {
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host');
  return host ? `${proto}://${host}` : env.publicApiUrl;
}

function resolveDefaultFrontendReturnUrl(req: Request): string {
  const requested = typeof req.query.returnTo === 'string' ? req.query.returnTo.trim() : '';
  if (
    requested &&
    (requested.startsWith('http://') ||
      requested.startsWith('https://') ||
      requested.startsWith('frameline://') ||
      requested.startsWith('exp://'))
  ) {
    return requested;
  }
  const referer = req.get('referer');
  if (referer) {
    try {
      const parsed = new URL(referer);
      return `${parsed.origin}/`;
    } catch {
      // Ignore malformed referer
    }
  }
  return `${env.frontendUrl}/`;
}

function appendQueryParams(baseUrl: string, params: Record<string, string>): string {
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

function signOAuthState(payload: { provider: string; returnTo: string }): string {
  return jwt.sign({ ...payload, nonce: crypto.randomUUID() }, env.jwtSecret, {
    expiresIn: '10m',
  });
}

function verifyOAuthState(stateToken: string): { provider: string; returnTo: string } {
  return jwt.verify(stateToken, env.jwtSecret) as { provider: string; returnTo: string };
}

async function upsertOAuthUserAndMintToken(input: {
  provider: Exclude<AuthProvider, 'email' | 'phone'>;
  providerAccountId: string;
  name: string;
  email?: string;
  telegramUsername?: string;
  avatarUrl?: string;
}): Promise<string> {
  const store = getStore();
  let existing =
    (await store.findUserByProvider(input.provider, input.providerAccountId)) ??
    (input.email ? await store.findUserByEmail(input.email) : null);

  if (!existing) {
    const cleanTg = input.telegramUsername
      ? `@${input.telegramUsername.replace(/^@+/, '')}`
      : undefined;

    const user = await store.createUser({
      name: input.name || 'Creator',
      email: input.email,
      telegramUsername: cleanTg,
      emailVerified: Boolean(input.email),
      authProvider: input.provider,
      providerAccountId: input.providerAccountId,
      avatarUrl: input.avatarUrl,
    });
    await provisionStarterWorkspace(user.id);
    existing = { user };
  }

  return signAuthToken({
    userId: existing.user.id,
    email: existing.user.email,
    phoneNumber: existing.user.phoneNumber,
    role: existing.user.role,
  });
}

function verifyTelegramLoginHash(data: Record<string, string>, botToken: string): boolean {
  const receivedHash = data.hash;
  if (!receivedHash) return false;
  const checkString = Object.keys(data)
    .filter((k) => k !== 'hash' && k !== 'returnTo' && k !== 'state' && data[k] !== undefined)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const computedHash = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(computedHash), Buffer.from(receivedHash));
}

function getProviderReadiness(origin: string) {
  return {
    google: {
      configured: Boolean(env.oauth.googleClientId && env.oauth.googleClientSecret),
      callbackUrl: `${origin}/api/auth/oauth/google/callback`,
      requiredEnv: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    },
    facebook: {
      configured: Boolean(env.oauth.facebookAppId && env.oauth.facebookAppSecret),
      callbackUrl: `${origin}/api/auth/oauth/facebook/callback`,
      requiredEnv: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    },
    telegram: {
      configured: Boolean(env.oauth.telegramBotToken),
      callbackUrl: `${origin}/api/auth/oauth/telegram/callback`,
      requiredEnv: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_BOT_USERNAME'],
    },
    apple: {
      configured: Boolean(env.oauth.appleClientId),
      callbackUrl: `${origin}/api/auth/oauth/apple/callback`,
      requiredEnv: ['APPLE_CLIENT_ID', 'APPLE_CLIENT_SECRET'],
    },
  };
}

router.get('/providers', (req, res) => {
  const origin = resolveRequestOrigin(req);
  res.json({
    success: true,
    data: getProviderReadiness(origin),
  });
});

/**
 * Real OAuth 2.0 Redirect Endpoint: Sends browser straight to Google, Facebook, Telegram, or Apple.
 */
router.get(
  '/oauth/:provider/start',
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider) as Exclude<AuthProvider, 'email' | 'phone'>;
    const origin = resolveRequestOrigin(req);
    const returnTo = resolveDefaultFrontendReturnUrl(req);
    const state = signOAuthState({ provider, returnTo });
    const callbackUrl = `${origin}/api/auth/oauth/${provider}/callback`;

    if (provider === 'google') {
      if (!env.oauth.googleClientId || !env.oauth.googleClientSecret) {
        res.redirect(
          appendQueryParams(returnTo, {
            oauthSetup: 'google',
            oauthCallback: callbackUrl,
          })
        );
        return;
      }
      const authUrl = appendQueryParams('https://accounts.google.com/o/oauth2/v2/auth', {
        client_id: env.oauth.googleClientId,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'select_account',
        state,
      });
      res.redirect(authUrl);
      return;
    }

    if (provider === 'facebook') {
      if (!env.oauth.facebookAppId || !env.oauth.facebookAppSecret) {
        res.redirect(
          appendQueryParams(returnTo, {
            oauthSetup: 'facebook',
            oauthCallback: callbackUrl,
          })
        );
        return;
      }
      const authUrl = appendQueryParams('https://www.facebook.com/v20.0/dialog/oauth', {
        client_id: env.oauth.facebookAppId,
        redirect_uri: callbackUrl,
        scope: 'email,public_profile',
        state,
      });
      res.redirect(authUrl);
      return;
    }

    if (provider === 'telegram') {
      if (!env.oauth.telegramBotToken) {
        res.redirect(
          appendQueryParams(returnTo, {
            oauthSetup: 'telegram',
            oauthCallback: callbackUrl,
          })
        );
        return;
      }
      const botId = env.oauth.telegramBotToken.split(':')[0] ?? '';
      const telegramReturn = appendQueryParams(callbackUrl, { state });
      const authUrl = appendQueryParams('https://oauth.telegram.org/auth', {
        bot_id: botId,
        origin,
        request_access: 'write',
        return_to: telegramReturn,
      });
      res.redirect(authUrl);
      return;
    }

    if (provider === 'apple') {
      if (!env.oauth.appleClientId) {
        res.redirect(
          appendQueryParams(returnTo, {
            oauthSetup: 'apple',
            oauthCallback: callbackUrl,
          })
        );
        return;
      }
      const authUrl = appendQueryParams('https://appleid.apple.com/auth/authorize', {
        client_id: env.oauth.appleClientId,
        redirect_uri: callbackUrl,
        response_type: 'code id_token',
        scope: 'name email',
        response_mode: 'form_post',
        state,
      });
      res.redirect(authUrl);
      return;
    }

    throw new AppError(`Unsupported OAuth provider: ${provider}`, 400, 'UNSUPPORTED_PROVIDER');
  })
);

/**
 * Real OAuth 2.0 Callback Handler (Google, Facebook, Telegram, Apple)
 */
const handleOAuthCallback = asyncHandler(async (req, res) => {
  const provider = String(req.params.provider) as Exclude<AuthProvider, 'email' | 'phone'>;
  const origin = resolveRequestOrigin(req);
  const callbackUrl = `${origin}/api/auth/oauth/${provider}/callback`;

  const stateToken =
    (typeof req.query.state === 'string' && req.query.state) ||
    (typeof req.body?.state === 'string' && req.body.state) ||
    '';

  let returnTo = `${env.frontendUrl}/`;
  if (stateToken) {
    try {
      const verified = verifyOAuthState(stateToken);
      returnTo = verified.returnTo;
    } catch {
      res.redirect(
        appendQueryParams(returnTo, { authError: 'OAuth session expired. Please try again.' })
      );
      return;
    }
  }

  const providerError =
    typeof req.query.error === 'string' ? req.query.error_description || req.query.error : null;
  if (providerError) {
    res.redirect(appendQueryParams(returnTo, { authError: String(providerError) }));
    return;
  }

  try {
    if (provider === 'google') {
      const code = String(req.query.code ?? '');
      if (!code || !env.oauth.googleClientId || !env.oauth.googleClientSecret) {
        throw new Error('Missing Google OAuth authorization code or credentials.');
      }

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.oauth.googleClientId,
          client_secret: env.oauth.googleClientSecret,
          redirect_uri: callbackUrl,
          grant_type: 'authorization_code',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string; error_description?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error_description || 'Google token exchange failed.');
      }

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profile = (await profileRes.json()) as {
        sub: string;
        name?: string;
        email?: string;
        picture?: string;
      };

      const jwtToken = await upsertOAuthUserAndMintToken({
        provider: 'google',
        providerAccountId: profile.sub,
        name: profile.name || profile.email?.split('@')[0] || 'Google User',
        email: profile.email,
        avatarUrl: profile.picture,
      });

      res.redirect(appendQueryParams(returnTo, { authToken: jwtToken }));
      return;
    }

    if (provider === 'facebook') {
      const code = String(req.query.code ?? '');
      if (!code || !env.oauth.facebookAppId || !env.oauth.facebookAppSecret) {
        throw new Error('Missing Facebook OAuth authorization code or credentials.');
      }

      const tokenUrl = appendQueryParams('https://graph.facebook.com/v20.0/oauth/access_token', {
        client_id: env.oauth.facebookAppId,
        client_secret: env.oauth.facebookAppSecret,
        redirect_uri: callbackUrl,
        code,
      });
      const tokenRes = await fetch(tokenUrl);
      const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: { message: string } };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error?.message || 'Facebook token exchange failed.');
      }

      const profileUrl = appendQueryParams('https://graph.facebook.com/me', {
        fields: 'id,name,email,picture.type(large)',
        access_token: tokenJson.access_token,
      });
      const profileRes = await fetch(profileUrl);
      const profile = (await profileRes.json()) as {
        id: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
      };

      const jwtToken = await upsertOAuthUserAndMintToken({
        provider: 'facebook',
        providerAccountId: profile.id,
        name: profile.name || 'Facebook User',
        email: profile.email,
        avatarUrl: profile.picture?.data?.url,
      });

      res.redirect(appendQueryParams(returnTo, { authToken: jwtToken }));
      return;
    }

    if (provider === 'telegram') {
      if (!env.oauth.telegramBotToken) {
        throw new Error('Telegram bot token is not configured.');
      }
      const queryRecord: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.query)) {
        if (typeof v === 'string') queryRecord[k] = v;
      }

      if (!verifyTelegramLoginHash(queryRecord, env.oauth.telegramBotToken)) {
        throw new Error('Telegram signature verification failed.');
      }

      const fullName = [queryRecord.first_name, queryRecord.last_name].filter(Boolean).join(' ');
      const jwtToken = await upsertOAuthUserAndMintToken({
        provider: 'telegram',
        providerAccountId: queryRecord.id || queryRecord.username || 'tg_user',
        name: fullName || queryRecord.username || 'Telegram User',
        telegramUsername: queryRecord.username,
        avatarUrl: queryRecord.photo_url,
      });

      res.redirect(appendQueryParams(returnTo, { authToken: jwtToken }));
      return;
    }

    if (provider === 'apple') {
      const idToken =
        (typeof req.body?.id_token === 'string' && req.body.id_token) ||
        (typeof req.query.id_token === 'string' && req.query.id_token) ||
        '';
      const decoded = idToken ? (jwt.decode(idToken) as { sub?: string; email?: string } | null) : null;
      if (!decoded?.sub) {
        throw new Error('Apple identity token missing.');
      }

      const jwtToken = await upsertOAuthUserAndMintToken({
        provider: 'apple',
        providerAccountId: decoded.sub,
        name: decoded.email?.split('@')[0] || 'Apple User',
        email: decoded.email,
      });

      res.redirect(appendQueryParams(returnTo, { authToken: jwtToken }));
      return;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OAuth sign-in failed.';
    res.redirect(appendQueryParams(returnTo, { authError: message }));
  }
});

router.get('/oauth/:provider/callback', handleOAuthCallback);
router.post('/oauth/:provider/callback', handleOAuthCallback);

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
    const rawId = body.email.trim();

    const record = rawId.includes('@')
      ? await store.findUserByEmail(rawId)
      : await store.findUserByPhone(normalizePhone(rawId));

    if (!record || !record.passwordHash) {
      throw new AppError('Invalid ID or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(body.password, record.passwordHash);
    if (!valid) {
      throw new AppError('Invalid ID or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      userId: record.user.id,
      email: record.user.email,
      phoneNumber: record.user.phoneNumber,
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

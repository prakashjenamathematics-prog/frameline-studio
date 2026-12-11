import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { FrameLineApiClient, FrameLineApiError, type JobRecord } from '@frameline/shared';
import { createApp } from '../app';
import { env } from '../config/env';
import { configureDataStore, memoryStore } from '../repositories/store';

async function pollJobUntilDone(client: FrameLineApiClient, jobId: string): Promise<JobRecord> {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const job = await client.getJob(jobId);
    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      return job;
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  throw new Error(`Timed out waiting for job ${jobId}`);
}

test('FrameLine Studio REST API full end-to-end workflow (Auth -> Characters -> Breakdown -> AI Gen -> Captions -> Magic Resize -> FFmpeg Export)', async () => {
  memoryStore.clear();
  configureDataStore(true);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  let authToken: string | null = null;

  const client = new FrameLineApiClient({
    baseUrl: `${origin}/api`,
    getToken: () => authToken,
  });

  try {
    // 1. Health endpoint
    const healthRes = await fetch(`${origin}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      success: boolean;
      data: { status: string; maxVideoDurationSec: number; ffmpegAvailable: boolean };
    };
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.data.maxVideoDurationSec, 1200);

    // 2. Register & authenticate
    const session = await client.register({
      name: 'Prakash Director',
      email: 'director@frameline.studio',
      password: 'Password123!',
    });
    assert.ok(session.token.length > 20);
    authToken = session.token;

    const me = await client.getMe();
    assert.equal(me.email, 'director@frameline.studio');

    // 3. Create Brand Kit & Character Library entries
    const brandKit = await client.createBrandKit({
      name: 'Studio Matte Brand',
      primaryColor: '#2563EB',
    });
    assert.equal(brandKit.name, 'Studio Matte Brand');

    const rohan = await client.createCharacter({
      name: 'Rohan Nair',
      handle: '@Rohan',
      descriptionPrompt: 'Documentary presenter in matte slate field jacket, warm daylight',
      voiceId: 'fl_en_in_rohan',
      voiceLanguage: 'en',
      visualSeed: 424242,
    });
    assert.equal(rohan.handle, 'Rohan');

    // 4. Create Project from template & run Auto-Scene Breakdown
    const project = await client.createProject({
      title: 'Solar Microgrids of Odisha',
      templateId: 'tpl_yt_doc_20m',
      aspectRatio: '16:9',
      fps: 30,
      scriptLanguage: 'en',
      voiceoverLanguage: 'hi',
      subtitleLanguage: 'or',
    });
    assert.equal(project.aspectRatio, '16:9');
    assert.equal(project.timeline.tracks.length, 6);

    const breakdown = await client.breakdownScript(project.id, {
      rawScript: [
        '# Village Dawn',
        'So um @Rohan arrives at the coastal solar microgrid just after sunrise. Fresh panels catch the morning breeze across the courtyard.',
        '# Clean Energy Impact',
        '@Rohan meets local engineers checking battery inverters that power the entire school and clinic cleanly through the night.',
      ].join('\n'),
      scriptLanguage: 'en',
      voiceoverLanguage: 'hi',
      subtitleLanguage: 'or',
      autoRemoveFillers: true,
      bilingualSubtitles: true,
    });

    assert.ok(breakdown.scenes.length >= 2);
    assert.equal(breakdown.chapters.length, 2);
    assert.equal(breakdown.matchedCharacters.length, 1);
    assert.equal(breakdown.scenes[0]?.characterIds[0], rohan.id);
    assert.ok(!breakdown.scenes[0]?.narrationText.includes('um'));

    // 5. Generate all scenes asynchronously (Video MP4 + Voiceover WAV + Thumbnails)
    const batchJob = await client.generateAllScenes(project.id);
    const doneBatch = await pollJobUntilDone(client, batchJob.id);
    assert.equal(doneBatch.status, 'completed', doneBatch.errorMessage);

    const hydratedAfterGen = await client.getProject(project.id);
    assert.equal(hydratedAfterGen.status, 'editing');
    const videoTrack = hydratedAfterGen.timeline.tracks.find((t) => t.type === 'video');
    const voiceTrack = hydratedAfterGen.timeline.tracks.find((t) => t.type === 'voiceover');
    assert.ok((videoTrack?.clips.length ?? 0) >= 2);
    assert.ok((voiceTrack?.clips.length ?? 0) >= 2);

    // Verify generated media URL is actually downloadable over HTTP /storage/*
    const firstClipUrl = videoTrack!.clips[0]!.mediaUrl!;
    const mediaFetch = await fetch(`${origin}${firstClipUrl}`);
    assert.equal(mediaFetch.status, 200);
    const mediaBytes = (await mediaFetch.arrayBuffer()).byteLength;
    assert.ok(mediaBytes > 100);

    // 6. Generate multilingual + bilingual AI Auto-Captions
    const captionJob = await client.generateAutoCaptions(project.id, {
      subtitleLanguage: 'or',
      bilingual: true,
    });
    const doneCaptions = await pollJobUntilDone(client, captionJob.id);
    assert.equal(doneCaptions.status, 'completed', doneCaptions.errorMessage);

    const afterCaptions = await client.getProject(project.id);
    const textTrack = afterCaptions.timeline.tracks.find((t) => t.type === 'text_caption');
    assert.ok((textTrack?.clips.length ?? 0) >= 2);
    assert.ok(afterCaptions.transcript.length >= 2);

    // 7. Canva Magic Resize (16:9 -> 9:16) & optimistic syncVersion check
    const resized = await client.magicResize(project.id, '9:16');
    assert.equal(resized.aspectRatio, '9:16');
    assert.ok(resized.syncVersion > afterCaptions.syncVersion);

    await assert.rejects(
      () =>
        client.updateProject(project.id, {
          title: 'Stale Mobile Edit',
          device: 'mobile',
          expectedSyncVersion: 1,
        }),
      (err: unknown) => err instanceof FrameLineApiError && err.status === 409
    );

    // 8. Server-side FFmpeg Cloud Export (MP4 + SRT + Chapters)
    const exportJob = await client.startExport(project.id, {
      resolution: '720p',
      fps: 30,
      format: 'mp4',
      codec: 'h264',
      captionMode: 'srt',
      includeChapters: true,
    });
    const doneExport = await pollJobUntilDone(client, exportJob.id);
    assert.equal(doneExport.status, 'completed', doneExport.errorMessage);
    assert.ok(doneExport.result?.outputUrl?.endsWith('.mp4'));
    assert.ok(doneExport.result?.subtitleUrl?.endsWith('.srt'));

    // Confirm exported MP4 and SRT are live over HTTP
    const mp4Res = await fetch(`${origin}${doneExport.result!.outputUrl!}`);
    assert.equal(mp4Res.status, 200);
    assert.ok((await mp4Res.arrayBuffer()).byteLength > 500);

    const srtRes = await fetch(`${origin}${doneExport.result!.subtitleUrl!}`);
    assert.equal(srtRes.status, 200);
    const srtText = await srtRes.text();
    assert.ok(srtText.includes('-->'));

    // 9. Multi-provider sign-in (Lookup, Phone OTP, Gmail, Facebook, Telegram, Apple) + Real File Upload
    const emailLookup = await client.lookupIdentifier('director@frameline.studio');
    assert.equal(emailLookup.kind, 'email');
    assert.equal(emailLookup.exists, true);

    const phoneLookup = await client.lookupIdentifier('+919876543210');
    assert.equal(phoneLookup.kind, 'phone');
    assert.equal(phoneLookup.exists, false);

    const otpReq = await client.requestPhoneOtp({ phoneNumber: '+919876543210' });
    assert.ok(otpReq.devOtp && otpReq.devOtp.length === 6);
    const phoneSession = await client.verifyPhoneOtp({
      phoneNumber: '+919876543210',
      challengeId: otpReq.challengeId,
      otp: otpReq.devOtp,
      name: 'Mobile Creator',
    });
    assert.equal(phoneSession.user.authProvider, 'phone');

    // Verify real OAuth redirect behavior:
    // (a) When OAuth credentials are unset, /start redirects with ?oauthSetup=google&oauthCallback=...
    const prevOAuthCheck = { ...env.oauth };
    const origFetch = globalThis.fetch;
    try {
      env.oauth.googleClientId = undefined;
      env.oauth.googleClientSecret = undefined;
      const unsetRes = await fetch(
        `${origin}/api/auth/oauth/google/start?returnTo=${encodeURIComponent('http://localhost:5173/')}`,
        { redirect: 'manual' }
      );
      assert.equal(unsetRes.status, 302);
      const unsetLocation = new URL(unsetRes.headers.get('location') ?? '');
      assert.equal(unsetLocation.searchParams.get('oauthSetup'), 'google');
      assert.ok(unsetLocation.searchParams.get('oauthCallback')?.includes('/api/auth/oauth/google/callback'));
      assert.equal(unsetLocation.searchParams.get('authToken'), null);

      // (b) With real provider credentials configured, /start -> provider -> /callback mints verified JWT
      env.oauth.googleClientId = 'test-google-client-id';
      env.oauth.googleClientSecret = 'test-google-client-secret';
      env.oauth.telegramBotToken = '123456789:test_telegram_bot_token_secret';
      env.oauth.telegramBotUsername = 'FrameLineTestBot';

      globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr === 'https://oauth2.googleapis.com/token') {
          return new Response(JSON.stringify({ access_token: 'mock-google-access-token' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (urlStr === 'https://www.googleapis.com/oauth2/v3/userinfo') {
          return new Response(
            JSON.stringify({
              sub: 'google-sub-101',
              name: 'Gmail User',
              email: 'creator.gmail@gmail.com',
              picture: 'https://example.com/avatar.png',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return origFetch(input, init);
      }) as typeof fetch;

      // Google OAuth /start -> /callback -> /api/auth/me
      const googleStart = await origFetch(
        `${origin}/api/auth/oauth/google/start?returnTo=${encodeURIComponent('http://localhost:5173/')}`,
        { redirect: 'manual' }
      );
      assert.equal(googleStart.status, 302);
      const googleAuthUrl = new URL(googleStart.headers.get('location') ?? '');
      assert.equal(googleAuthUrl.origin, 'https://accounts.google.com');
      const googleState = googleAuthUrl.searchParams.get('state') ?? '';
      assert.ok(googleState.length > 10);

      const googleCallback = await origFetch(
        `${origin}/api/auth/oauth/google/callback?code=g_auth_code&state=${encodeURIComponent(googleState)}`,
        { redirect: 'manual' }
      );
      assert.equal(googleCallback.status, 302);
      const googleReturn = new URL(googleCallback.headers.get('location') ?? '');
      const googleJwt = googleReturn.searchParams.get('authToken');
      assert.ok(googleJwt && googleJwt.length > 20);

      const savedToken = authToken;
      authToken = googleJwt;
      const googleMe = await client.getMe();
      assert.equal(googleMe.authProvider, 'google');
      assert.equal(googleMe.email, 'creator.gmail@gmail.com');
      authToken = savedToken;

      // Telegram OAuth /start -> HMAC-SHA256 verified /callback
      const tgStart = await origFetch(
        `${origin}/api/auth/oauth/telegram/start?returnTo=${encodeURIComponent('http://localhost:5173/')}`,
        { redirect: 'manual' }
      );
      assert.equal(tgStart.status, 302);
      const tgAuthUrl = new URL(tgStart.headers.get('location') ?? '');
      assert.equal(tgAuthUrl.origin, 'https://oauth.telegram.org');
      const tgReturnToUrl = new URL(tgAuthUrl.searchParams.get('return_to') ?? '');
      const tgState = tgReturnToUrl.searchParams.get('state') ?? '';
      assert.ok(tgState.length > 10);

      const tgPayload: Record<string, string> = {
        auth_date: String(Math.floor(Date.now() / 1000)),
        first_name: 'Telegram',
        id: '987654321',
        last_name: 'Creator',
        username: 'frameline_tg',
      };
      const tgCheckString = Object.keys(tgPayload)
        .sort()
        .map((k) => `${k}=${tgPayload[k]}`)
        .join('\n');
      const tgSecretKey = crypto.createHash('sha256').update(env.oauth.telegramBotToken).digest();
      const tgHash = crypto.createHmac('sha256', tgSecretKey).update(tgCheckString).digest('hex');

      const tgCallbackParams = new URLSearchParams({
        ...tgPayload,
        hash: tgHash,
        state: tgState,
      });
      const tgCallback = await origFetch(
        `${origin}/api/auth/oauth/telegram/callback?${tgCallbackParams.toString()}`,
        { redirect: 'manual' }
      );
      assert.equal(tgCallback.status, 302);
      const tgReturn = new URL(tgCallback.headers.get('location') ?? '');
      const tgJwt = tgReturn.searchParams.get('authToken');
      assert.ok(tgJwt && tgJwt.length > 20);

      authToken = tgJwt;
      const tgMe = await client.getMe();
      assert.equal(tgMe.authProvider, 'telegram');
      assert.equal(tgMe.telegramUsername, '@frameline_tg');
      authToken = savedToken;
    } finally {
      globalThis.fetch = origFetch;
      Object.assign(env.oauth, prevOAuthCheck);
    }

    // Adobe-style Create Account: Step 1 request email code -> Step 2 verify & create profile
    const emailReq = await client.requestEmailVerification({
      email: 'verified.adobe.user@gmail.com',
    });
    assert.ok(emailReq.devCode && emailReq.devCode.length === 6);
    const verifiedAccount = await client.register({
      firstName: 'Prakash',
      lastName: 'Jena',
      email: 'verified.adobe.user@gmail.com',
      password: 'Password123!',
      country: 'India',
      birthMonth: 5,
      birthYear: 1999,
      emailChallengeId: emailReq.challengeId,
      emailCode: emailReq.devCode,
    });
    assert.equal(verifiedAccount.user.emailVerified, true);
    assert.equal(verifiedAccount.user.firstName, 'Prakash');
    assert.equal(verifiedAccount.user.country, 'India');

    // Verify real OAuth provider redirect URLs (Google, Facebook, Telegram, Apple)
    const providers = await client.getAuthProviders();
    assert.ok(providers.google.callbackUrl.endsWith('/api/auth/oauth/google/callback'));
    assert.ok(providers.facebook.callbackUrl.endsWith('/api/auth/oauth/facebook/callback'));

    const prevOAuth = { ...env.oauth };
    try {
      env.oauth.googleClientId = 'test-google-client-id';
      env.oauth.googleClientSecret = 'test-google-secret';
      env.oauth.facebookAppId = 'test-fb-app-id';
      env.oauth.facebookAppSecret = 'test-fb-secret';
      env.oauth.telegramBotToken = '123456:TEST_BOT_TOKEN';
      env.oauth.appleClientId = 'com.frameline.studio.web';
      env.oauth.appleClientSecret = 'test-apple-client-secret';

      const googleStart = await fetch(
        `${origin}/api/auth/oauth/google/start?returnTo=${encodeURIComponent(origin + '/')}`,
        { redirect: 'manual' }
      );
      assert.equal(googleStart.status, 302);
      assert.ok(
        googleStart.headers.get('location')?.startsWith('https://accounts.google.com/o/oauth2/v2/auth')
      );

      const fbStart = await fetch(
        `${origin}/api/auth/oauth/facebook/start?returnTo=${encodeURIComponent(origin + '/')}`,
        { redirect: 'manual' }
      );
      assert.equal(fbStart.status, 302);
      assert.ok(
        fbStart.headers.get('location')?.startsWith('https://www.facebook.com/v20.0/dialog/oauth')
      );

      const tgStart = await fetch(
        `${origin}/api/auth/oauth/telegram/start?returnTo=${encodeURIComponent(origin + '/')}`,
        { redirect: 'manual' }
      );
      assert.equal(tgStart.status, 302);
      assert.ok(tgStart.headers.get('location')?.startsWith('https://oauth.telegram.org/auth'));

      const appleStart = await fetch(
        `${origin}/api/auth/oauth/apple/start?returnTo=${encodeURIComponent(origin + '/')}`,
        { redirect: 'manual' }
      );
      assert.equal(appleStart.status, 302);
      assert.ok(
        appleStart.headers.get('location')?.startsWith('https://appleid.apple.com/auth/authorize')
      );
    } finally {
      Object.assign(env.oauth, prevOAuth);
    }

    // Upload a real PNG image asset
    const uploaded = await client.uploadMediaFile({
      projectId: project.id,
      type: 'image',
      name: 'overlay-logo.png',
      mimeType: 'image/png',
      dataBase64:
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    });
    assert.ok(uploaded.url.startsWith('/storage/uploads/'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Batch scene generation and auto-captions clamp timelines cleanly at 20-minute limit', async () => {
  memoryStore.clear();
  configureDataStore(true);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  let authToken: string | null = null;

  const client = new FrameLineApiClient({
    baseUrl: `${origin}/api`,
    getToken: () => authToken,
  });

  try {
    const reg = await client.register({
      name: 'Batch Tester',
      email: 'batch.limit@frameline.studio',
      password: 'Password123!',
    });
    authToken = reg.token;

    const project = await client.createProject({
      title: '20-Min Overflow Guard',
      aspectRatio: '16:9',
      fps: 30,
    });

    // 5 scenes locked at 260s each -> 1300s raw total (> 1200s limit)
    const oversizedScenes = Array.from({ length: 5 }, (_, idx) => ({
      id: `scene_over_${idx + 1}`,
      order: idx,
      title: `Long Scene ${idx + 1}`,
      narrationText: `Narration segment ${idx + 1} validating 20-minute boundary.`,
      visualPrompt: `Wide cinematic harbor shot ${idx + 1}`,
      characterHandles: [],
      characterIds: [],
      camera: {
        shotType: 'wide' as const,
        movement: 'static' as const,
        motionIntensity: 3,
        lightingMood: 'natural_daylight' as const,
        lensMm: 35,
      },
      estimatedDurationSec: 260,
      lockedDurationSec: 260,
      status: 'draft' as const,
    }));

    await client.updateProject(project.id, {
      scenes: oversizedScenes,
      expectedSyncVersion: project.syncVersion,
    });

    const batchJob = await client.generateAllScenes(project.id);
    const completedBatch = await pollJobUntilDone(client, batchJob.id);
    assert.equal(completedBatch.status, 'completed');

    const captionsJob = await client.generateAutoCaptions(project.id, {});
    const completedCaptions = await pollJobUntilDone(client, captionsJob.id);
    assert.equal(completedCaptions.status, 'completed');

    const finalProject = await client.getProject(project.id);
    assert.ok(finalProject.timeline.durationSec <= 1200);
    assert.equal(finalProject.scenes.every((s) => s.status === 'ready'), true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

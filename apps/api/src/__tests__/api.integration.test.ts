import assert from 'node:assert/strict';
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

    const gmailSession = await client.oauthLogin({
      provider: 'google',
      name: 'Gmail User',
      email: 'creator.gmail@gmail.com',
    });
    assert.equal(gmailSession.user.authProvider, 'google');

    const fbSession = await client.oauthLogin({
      provider: 'facebook',
      name: 'Facebook Creator',
      email: 'creator.fb@facebook.com',
    });
    assert.equal(fbSession.user.authProvider, 'facebook');

    const tgSession = await client.oauthLogin({
      provider: 'telegram',
      name: 'Telegram Creator',
      telegramUsername: 'frameline_tg',
    });
    assert.equal(tgSession.user.authProvider, 'telegram');
    assert.equal(tgSession.user.telegramUsername, '@frameline_tg');

    const appleSession = await client.oauthLogin({
      provider: 'apple',
      name: 'Apple Creator',
      email: 'creator@icloud.com',
    });
    assert.equal(appleSession.user.authProvider, 'apple');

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

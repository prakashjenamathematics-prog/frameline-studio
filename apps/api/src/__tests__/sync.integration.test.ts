import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { FrameLineApiClient, FrameLineApiError } from '@frameline/shared';
import { createApp } from '../app';
import { configureDataStore, memoryStore } from '../repositories/store';

test('Phase 5: Real-time Web <-> Mobile SSE Cloud Sync, Conflict Guard, and 1080p 60fps Export', async () => {
  memoryStore.clear();
  configureDataStore(true);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;

  let sharedToken: string | null = null;
  const webClient = new FrameLineApiClient({
    baseUrl: `${origin}/api`,
    getToken: () => sharedToken,
  });
  const mobileClient = new FrameLineApiClient({
    baseUrl: `${origin}/api`,
    getToken: () => sharedToken,
  });

  try {
    const session = await webClient.register({
      name: 'Sync Director',
      email: 'sync.director@frameline.app',
      password: 'Password123!',
    });
    sharedToken = session.token;

    const projects = await webClient.listProjects();
    assert.ok(projects.length >= 1);
    const projectId = projects[0]!.id;

    const webInitial = await webClient.getProject(projectId);
    const mobileInitial = await mobileClient.getProject(projectId);
    assert.equal(webInitial.syncVersion, mobileInitial.syncVersion);

    // Connect SSE stream from Web side using query token
    const sseAbort = new AbortController();
    const sseRes = await fetch(
      `${origin}/api/projects/${projectId}/events?token=${encodeURIComponent(sharedToken)}`,
      { signal: sseAbort.signal }
    );
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();

    // Read initial "connected" event
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    assert.ok(firstText.includes('event: connected'));

    // Mobile edits project -> increments syncVersion & emits SSE project_updated
    const mobileUpdated = await mobileClient.updateProject(projectId, {
      title: 'Edited on Mobile Touch Timeline',
      device: 'mobile',
      expectedSyncVersion: mobileInitial.syncVersion,
    });
    assert.equal(mobileUpdated.syncVersion, mobileInitial.syncVersion + 1);
    assert.equal(mobileUpdated.lastEditedByDevice, 'mobile');

    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    assert.ok(secondText.includes('event: project_updated'));
    assert.ok(secondText.includes('"lastEditedByDevice":"mobile"'));

    // Sync status reflects mobile edit
    const status = await webClient.getSyncStatus(projectId);
    assert.equal(status.syncVersion, mobileUpdated.syncVersion);
    assert.equal(status.lastEditedByDevice, 'mobile');

    // Stale Web save triggers 409 SYNC_CONFLICT with serverSyncVersion
    await assert.rejects(
      () =>
        webClient.updateProject(projectId, {
          title: 'Stale Web Save',
          device: 'web',
          expectedSyncVersion: webInitial.syncVersion,
        }),
      (err: unknown) =>
        err instanceof FrameLineApiError &&
        err.status === 409 &&
        err.details?.serverSyncVersion === mobileUpdated.syncVersion
    );

    // Web reloads latest cloud state and saves cleanly
    const reloaded = await webClient.getProject(projectId);
    assert.equal(reloaded.title, 'Edited on Mobile Touch Timeline');
    const webSaved = await webClient.updateProject(projectId, {
      title: 'Synced Web + Mobile Master',
      device: 'web',
      expectedSyncVersion: reloaded.syncVersion,
    });
    assert.equal(webSaved.syncVersion, reloaded.syncVersion + 1);

    sseAbort.abort();
    await reader.cancel().catch(() => undefined);

    // Trigger 1080p 60fps cloud export and poll until completion
    const exportJob = await mobileClient.startExport(projectId, {
      resolution: '1080p',
      fps: 60,
      format: 'mp4',
      codec: 'h264',
      captionMode: 'srt',
      includeChapters: true,
    });

    let finalJob = exportJob;
    const deadline = Date.now() + 20000;
    while (
      Date.now() < deadline &&
      finalJob.status !== 'completed' &&
      finalJob.status !== 'failed'
    ) {
      await new Promise((r) => setTimeout(r, 150));
      finalJob = await mobileClient.getJob(exportJob.id);
    }

    assert.equal(finalJob.status, 'completed', finalJob.errorMessage);
    assert.ok(finalJob.result?.outputUrl?.endsWith('.mp4'));
    assert.equal(finalJob.result?.metadata?.width, 1920);
    assert.equal(finalJob.result?.metadata?.height, 1080);

    const jobsList = await webClient.listProjectJobs(projectId);
    assert.ok(jobsList.some((j) => j.id === finalJob.id && j.status === 'completed'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

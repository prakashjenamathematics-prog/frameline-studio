import { EventEmitter } from 'node:events';
import type { JobRecord, Project } from '@frameline/shared';

export type SyncEventPayload =
  | {
      type: 'project_updated';
      projectId: string;
      syncVersion: number;
      lastEditedByDevice: 'web' | 'mobile';
      updatedAt: string;
    }
  | {
      type: 'job_updated';
      projectId: string;
      job: JobRecord;
    };

class StudioSyncEventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  emitProjectUpdated(project: Pick<Project, 'id' | 'syncVersion' | 'lastEditedByDevice' | 'updatedAt'>): void {
    const payload: SyncEventPayload = {
      type: 'project_updated',
      projectId: project.id,
      syncVersion: project.syncVersion,
      lastEditedByDevice: project.lastEditedByDevice ?? 'web',
      updatedAt: project.updatedAt,
    };
    this.emitter.emit(`project:${project.id}`, payload);
  }

  emitJobUpdated(job: JobRecord): void {
    const payload: SyncEventPayload = {
      type: 'job_updated',
      projectId: job.projectId,
      job,
    };
    this.emitter.emit(`project:${job.projectId}`, payload);
  }

  subscribeProject(
    projectId: string,
    listener: (event: SyncEventPayload) => void
  ): () => void {
    const channel = `project:${projectId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }
}

export const syncEventBus = new StudioSyncEventBus();

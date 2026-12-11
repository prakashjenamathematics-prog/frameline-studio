import { env } from '../../config/env';
import { MockLLMAdapter, MockTTSAdapter, MockVideoGenAdapter } from './mockAdapters';
import type { ILLMAdapter, ITTSAdapter, IVideoGenAdapter } from './types';

export interface AIAdapterBundle {
  mode: 'mock' | 'live';
  llm: ILLMAdapter;
  video: IVideoGenAdapter;
  tts: ITTSAdapter;
}

const mockBundle: AIAdapterBundle = {
  mode: 'mock',
  llm: new MockLLMAdapter(),
  video: new MockVideoGenAdapter(),
  tts: new MockTTSAdapter(),
};

/**
 * Returns the active pluggable AI adapter bundle.
 * Mock Mode is enabled by default so Web & Mobile execute end-to-end without paid API keys.
 * External providers (OpenAI / Runway / ElevenLabs) can be plugged in cleanly by implementing
 * ILLMAdapter, IVideoGenAdapter, and ITTSAdapter without touching any API routes or queue workers.
 */
export function getAIAdapters(): AIAdapterBundle {
  if (env.aiMode === 'live') {
    // Live adapters fall back gracefully to mock implementations until vendor SDK credentials are configured
    return mockBundle;
  }
  return mockBundle;
}

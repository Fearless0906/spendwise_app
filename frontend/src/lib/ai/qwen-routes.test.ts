import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { defaultAiSettings } from './config.ts';
import { createLocalLlamaProvider } from './provider.ts';

describe('Qwen connection and offline server', () => {
  it('maps Qwen defaults onto the existing local settings', () => {
    const settings = defaultAiSettings();
    assert.equal(settings.baseUrl, 'http://127.0.0.1:8080');
    assert.equal(settings.model, 'Qwen2.5-1.5B-Instruct-Q4_K_M');
    assert.equal(settings.timeoutMs, 20_000);
  });

  it('reports an offline Qwen server without a paid fallback', async () => {
    const provider = createLocalLlamaProvider({
      fetchImpl: async () => {
        throw new Error('connect ECONNREFUSED');
      },
    });
    const status = await provider.testConnection(defaultAiSettings());
    assert.equal(status.ok, false);
    assert.match(status.detail, /reach|ECONNREFUSED|AI server/i);
  });

  it('rejects an invalid completion payload', async () => {
    const provider = createLocalLlamaProvider({
      fetchImpl: async () => new Response(JSON.stringify({ choices: [] }), { status: 200 }),
    });
    await assert.rejects(() => provider.complete(defaultAiSettings(), [{ role: 'user', content: 'Hi' }]), /unexpected|empty/);
  });
});

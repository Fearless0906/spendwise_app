import {
  AI_CATEGORIZE_TIMEOUT_MS,
  AI_CHAT_TIMEOUT_MS,
  AI_CONNECT_TIMEOUT_MS,
  AI_MAX_RETRIES,
  joinAiPath,
  parseAiBaseUrl,
  type AiProviderId,
  type AiSettings,
} from './config';
import { fetchWithRetry, type FetchLike } from './http';
import { readCompletionText } from './parse';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type AiConnectionStatus = {
  ok: boolean;
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  detail: string;
  checkedAt: string;
};

export type AiProvider = {
  id: AiProviderId;
  testConnection: (settings: AiSettings) => Promise<AiConnectionStatus>;
  complete: (
    settings: AiSettings,
    messages: ChatMessage[],
    options?: { timeoutMs?: number; temperature?: number; maxTokens?: number },
  ) => Promise<string>;
};

type LocalOptions = { fetchImpl?: FetchLike };

function status(settings: AiSettings, ok: boolean, detail: string): AiConnectionStatus {
  return {
    ok,
    provider: settings.provider,
    baseUrl: settings.baseUrl,
    model: settings.model,
    detail,
    checkedAt: new Date().toISOString(),
  };
}

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('The AI server did not return JSON');
  }
}

/** OpenAI-compatible llama.cpp (and future local servers) at a configurable base URL. */
export function createLocalLlamaProvider(options: LocalOptions = {}): AiProvider {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    id: 'local',
    async testConnection(settings) {
      const parsed = parseAiBaseUrl(settings.baseUrl);
      if (!parsed.ok) return status(settings, false, parsed.message);
      try {
        const modelsUrl = joinAiPath(settings.baseUrl, '/v1/models');
        const modelsResponse = await fetchWithRetry(
          modelsUrl,
          { method: 'GET' },
          { timeoutMs: Math.min(AI_CONNECT_TIMEOUT_MS, settings.timeoutMs || AI_CONNECT_TIMEOUT_MS), retries: 1, fetchImpl },
        );
        const payload = (await readJson(modelsResponse)) as { data?: { id?: string }[] };
        const ids = (payload.data ?? []).map((item) => item.id).filter(Boolean);
        const modelNote = ids.length
          ? ids.includes(settings.model)
            ? `Model ${settings.model} is listed`
            : `Server is up. Listed models: ${ids.slice(0, 4).join(', ')}`
          : 'Server is up';
        return status(settings, true, modelNote);
      } catch {
        try {
          await this.complete(settings, [{ role: 'user', content: 'Reply with the word pong.' }], {
            timeoutMs: AI_CONNECT_TIMEOUT_MS,
            maxTokens: 8,
          });
          return status(settings, true, 'Chat completions responded');
        } catch (error) {
          return status(settings, false, error instanceof Error ? error.message : 'Could not reach the AI server');
        }
      }
    },
    async complete(settings, messages, completeOptions) {
      const parsed = parseAiBaseUrl(settings.baseUrl);
      if (!parsed.ok) throw new Error(parsed.message);
      const response = await fetchWithRetry(
        joinAiPath(settings.baseUrl, '/v1/chat/completions'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: settings.model,
            messages,
            temperature: completeOptions?.temperature ?? 0.2,
            max_tokens: completeOptions?.maxTokens ?? 400,
            stream: false,
          }),
        },
        {
          timeoutMs: completeOptions?.timeoutMs ?? settings.timeoutMs ?? AI_CHAT_TIMEOUT_MS,
          retries: AI_MAX_RETRIES,
          fetchImpl,
        },
      );
      return readCompletionText(await readJson(response));
    },
  };
}

const providers: Record<AiProviderId, () => AiProvider> = {
  local: () => createLocalLlamaProvider(),
};

export function getAiProvider(id: AiProviderId, options?: LocalOptions): AiProvider {
  if (id === 'local' && options?.fetchImpl) return createLocalLlamaProvider(options);
  const factory = providers[id];
  if (!factory) throw new Error(`Unknown AI provider: ${id}`);
  return factory();
}

export { AI_CATEGORIZE_TIMEOUT_MS, AI_CHAT_TIMEOUT_MS };

import { z } from 'zod';

export const AI_PROVIDERS = ['local'] as const;
export type AiProviderId = (typeof AI_PROVIDERS)[number];

export const DEFAULT_AI_PROVIDER: AiProviderId = 'local';
export const DEFAULT_LOCAL_AI_BASE_URL = 'http://127.0.0.1:8080';
export const DEFAULT_LOCAL_AI_MODEL = 'Qwen2.5-1.5B-Instruct-Q4_K_M';

export const AI_CONNECT_TIMEOUT_MS = 8_000;
export const AI_CHAT_TIMEOUT_MS = 20_000;
export const AI_CATEGORIZE_TIMEOUT_MS = 12_000;
export const AI_MAX_RETRIES = 2;
export const DEFAULT_QWEN_TIMEOUT_MS = AI_CHAT_TIMEOUT_MS;

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(AI_PROVIDERS),
  baseUrl: z.string().trim().min(1),
  model: z.string().trim().min(1).max(120),
  timeoutMs: z.coerce.number().int().min(1000).max(120_000),
  language: z.enum(['en', 'fil', 'ceb']),
});
export type AiSettings = z.infer<typeof aiSettingsSchema>;

export const defaultAiSettings = (): AiSettings => ({
  enabled: true,
  provider: envProvider(),
  baseUrl: envBaseUrl(),
  model: envModel(),
  timeoutMs: envTimeoutMs(),
  language: 'en',
});

function envProvider(): AiProviderId {
  const value = process.env.EXPO_PUBLIC_AI_PROVIDER;
  return value === 'local' ? 'local' : DEFAULT_AI_PROVIDER;
}

/** QWEN_* names map onto the existing local AI settings. Expo only inlines EXPO_PUBLIC_* vars. */
function envBaseUrl() {
  const qwen = process.env.EXPO_PUBLIC_QWEN_BASE_URL?.trim();
  const legacy = process.env.EXPO_PUBLIC_LOCAL_AI_BASE_URL?.trim();
  return qwen || legacy || DEFAULT_LOCAL_AI_BASE_URL;
}

function envModel() {
  const qwen = process.env.EXPO_PUBLIC_QWEN_MODEL?.trim();
  const legacy = process.env.EXPO_PUBLIC_LOCAL_AI_MODEL?.trim();
  return qwen || legacy || DEFAULT_LOCAL_AI_MODEL;
}

function envTimeoutMs() {
  const raw = process.env.EXPO_PUBLIC_QWEN_TIMEOUT?.trim();
  const parsed = raw ? Number(raw) : DEFAULT_QWEN_TIMEOUT_MS;
  if (!Number.isFinite(parsed)) return DEFAULT_QWEN_TIMEOUT_MS;
  return Math.min(120_000, Math.max(1000, Math.round(parsed)));
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

export function parseAiBaseUrl(raw: string): { ok: true; url: URL } | { ok: false; message: string } {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, message: 'Enter a full URL, for example http://127.0.0.1:8080' };
  }
  if (url.username || url.password) {
    return { ok: false, message: 'The server URL cannot include a username or password' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, message: 'Use http or https' };
  }
  return { ok: true, url };
}

/** HTTP is accepted for loopback and private LAN hosts so a phone-local llama.cpp server can be reached. */
export function describeAiEndpoint(raw: string) {
  const parsed = parseAiBaseUrl(raw);
  if (!parsed.ok) return parsed.message;
  const host = parsed.url.hostname;
  if (parsed.url.protocol === 'https:') return 'HTTPS endpoint';
  if (LOOPBACK.has(host)) return 'HTTP on this device (loopback)';
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) return 'HTTP on the local network';
  return 'HTTP on a remote host — prefer HTTPS when the server is not on this device';
}

export function joinAiPath(baseUrl: string, path: string) {
  const parsed = parseAiBaseUrl(baseUrl);
  if (!parsed.ok) throw new Error(parsed.message);
  const root = parsed.url.toString().replace(/\/+$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;
  if (root.endsWith('/v1') && suffix.startsWith('/v1/')) return `${root}${suffix.slice(3)}`;
  return `${root}${suffix}`;
}

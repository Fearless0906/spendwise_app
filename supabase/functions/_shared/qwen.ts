/**
 * Server-side Qwen/llama.cpp client. The URL comes only from function secrets,
 * never from the caller, so this cannot be used as an open proxy.
 *
 * A hosted Edge Function cannot reach the phone's 127.0.0.1. The SpendWise app
 * on the same phone is what can call that loopback server. Do not publish the
 * model port to the internet.
 */

export type QwenConfig = { baseUrl: string; model: string; timeoutMs: number };

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

export function readQwenConfig(): QwenConfig {
  const timeout = Number(Deno.env.get('QWEN_TIMEOUT') ?? '20000');
  return {
    baseUrl: (Deno.env.get('QWEN_BASE_URL') ?? 'http://127.0.0.1:8080').replace(/\/+$/, ''),
    model: Deno.env.get('QWEN_MODEL') ?? 'Qwen2.5-1.5B-Instruct-Q4_K_M',
    timeoutMs: Number.isFinite(timeout) ? Math.min(120_000, Math.max(1000, timeout)) : 20_000,
  };
}

export function isLoopbackUrl(baseUrl: string) {
  try {
    return LOOPBACK.has(new URL(baseUrl).hostname);
  } catch {
    return false;
  }
}

export function unreachableReason(baseUrl: string) {
  if (isLoopbackUrl(baseUrl)) {
    return 'This backend cannot reach the phone loopback address 127.0.0.1. The SpendWise app on the same phone can call that local Qwen server. Do not expose the model port publicly.';
  }
  return 'The Qwen server did not respond.';
}

function join(baseUrl: string, path: string) {
  if (baseUrl.endsWith('/v1') && path.startsWith('/v1/')) return `${baseUrl}${path.slice(3)}`;
  return `${baseUrl}${path}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function qwenHealth(config = readQwenConfig()) {
  try {
    const response = await fetchWithTimeout(join(config.baseUrl, '/v1/models'), { method: 'GET' }, config.timeoutMs);
    if (!response.ok) return { reachable: false, model: config.model, reason: `Qwen returned ${response.status}` };
    return { reachable: true, model: config.model, reason: 'Qwen responded' };
  } catch {
    return { reachable: false, model: config.model, reason: unreachableReason(config.baseUrl) };
  }
}

export async function qwenComplete(
  messages: { role: string; content: string }[],
  config = readQwenConfig(),
) {
  const response = await fetchWithTimeout(
    join(config.baseUrl, '/v1/chat/completions'),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        max_tokens: 400,
        stream: false,
      }),
    },
    config.timeoutMs,
  );
  if (!response.ok) throw new Error(`Qwen returned ${response.status}`);
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('Qwen returned an empty completion');
  return content;
}

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced?.[1]?.trim() ?? trimmed;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI reply did not contain JSON');
  return JSON.parse(source.slice(start, end + 1));
}

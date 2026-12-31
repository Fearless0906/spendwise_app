export class AiHttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'AiHttpError';
  }
}

export type FetchLike = typeof fetch;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: FetchLike = fetch,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new AiHttpError('The AI server took too long to respond', undefined, true);
    }
    throw new AiHttpError(error instanceof Error ? error.message : 'Could not reach the AI server', undefined, true);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: { timeoutMs: number; retries: number; fetchImpl?: FetchLike },
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= options.retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, init, options.timeoutMs, options.fetchImpl);
      if (response.ok) return response;
      const retryable = response.status >= 500 || response.status === 429;
      if (!retryable || attempt === options.retries) {
        throw new AiHttpError(`AI server returned ${response.status}`, response.status, retryable);
      }
      lastError = new AiHttpError(`AI server returned ${response.status}`, response.status, true);
    } catch (error) {
      lastError = error;
      const retryable = error instanceof AiHttpError ? error.retryable : true;
      if (!retryable || attempt === options.retries) throw error;
    }
    await sleep(250 * 2 ** attempt);
  }
  throw lastError instanceof Error ? lastError : new Error('AI request failed');
}

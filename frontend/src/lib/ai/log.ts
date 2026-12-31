/** Logs AI events without questions, amounts, merchants, or other financial details. */
export function logAi(event: string, meta: { status?: string; durationMs?: number; offline?: boolean } = {}) {
  const parts = [`spendwise-ai ${event}`];
  if (meta.status) parts.push(`status=${meta.status}`);
  if (meta.durationMs !== undefined) parts.push(`durationMs=${meta.durationMs}`);
  if (meta.offline !== undefined) parts.push(`offline=${meta.offline}`);
  console.info(parts.join(' '));
}

export function isDuplicateRequest(input: {
  pending: boolean;
  text: string;
  lastText: string;
  lastAt: number;
  now?: number;
  windowMs?: number;
}) {
  if (input.pending) return true;
  const now = input.now ?? Date.now();
  return input.text === input.lastText && now - input.lastAt < (input.windowMs ?? 1500);
}

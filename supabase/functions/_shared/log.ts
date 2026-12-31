/** Edge logs omit questions, amounts, merchants, and other financial details. */
export function logAi(event: string, meta: { status?: string; durationMs?: number; offline?: boolean } = {}) {
  const parts = [`spendwise-ai ${event}`];
  if (meta.status) parts.push(`status=${meta.status}`);
  if (meta.durationMs !== undefined) parts.push(`durationMs=${meta.durationMs}`);
  if (meta.offline !== undefined) parts.push(`offline=${meta.offline}`);
  console.info(parts.join(' '));
}

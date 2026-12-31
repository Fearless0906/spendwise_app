import { corsHeaders } from '../_shared/cors.ts';
import { logAi } from '../_shared/log.ts';
import { extractJsonObject, qwenComplete, unreachableReason, readQwenConfig } from '../_shared/qwen.ts';
import { json, loadOwnedFinance, requireUser } from '../_shared/session.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let merchant = '';
  let amount: number | null = null;
  try {
    const body = await req.json();
    merchant = typeof body?.merchant === 'string' ? body.merchant.trim() : '';
    amount = typeof body?.amount === 'number' ? body.amount : null;
  } catch {
    return json({ error: 'Send a JSON body with a merchant' }, 400);
  }
  if (!merchant) return json({ error: 'Add a merchant' }, 400);

  const started = Date.now();
  try {
    const { categories } = await loadOwnedFinance(auth.supabase, auth.userId);
    const names = categories.map((category) => category.name);
    if (names.length === 0) return json({ error: 'No categories on this account' }, 400);
    try {
      const text = await qwenComplete([
        {
          role: 'system',
          content:
            `Reply with JSON only: {"category":"...","confidence":0.0,"explanation":"..."}. category must be exactly one of: ${names.join(', ')}.`,
        },
        { role: 'user', content: JSON.stringify({ merchant, amount, categories: names }) },
      ]);
      const parsed = extractJsonObject(text) as { category?: string; confidence?: number; explanation?: string; reason?: string };
      const match = names.find((name) => name.toLowerCase() === String(parsed.category ?? '').toLowerCase());
      if (!match) throw new Error('The AI suggested a category that is not in your list');
      const explanation = String(parsed.explanation ?? parsed.reason ?? '').trim();
      if (!explanation) throw new Error('The AI reply needs an explanation');
      const confidence = Math.min(1, Math.max(0, Number(parsed.confidence)));
      logAi('categorize', { status: 'ok', durationMs: Date.now() - started, offline: false });
      return json({ category: match, confidence, explanation, offline: false });
    } catch {
      logAi('categorize', { status: 'offline', durationMs: Date.now() - started, offline: true });
      return json({
        error: 'The local AI is offline or returned an invalid category',
        offline: true,
        reason: unreachableReason(readQwenConfig().baseUrl),
      }, 503);
    }
  } catch (error) {
    logAi('categorize', { status: 'error', durationMs: Date.now() - started });
    return json({ error: error instanceof Error ? error.message : 'Could not categorize' }, 400);
  }
});

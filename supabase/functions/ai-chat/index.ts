import { corsHeaders } from '../_shared/cors.ts';
import { buildFinanceSnapshot, snapshotForModel } from '../_shared/finance.ts';
import { logAi } from '../_shared/log.ts';
import { extractJsonObject, qwenComplete, unreachableReason, readQwenConfig } from '../_shared/qwen.ts';
import { json, loadOwnedFinance, requireUser } from '../_shared/session.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  let question = '';
  let history: { role: 'user' | 'assistant'; content: string }[] = [];
  try {
    const body = await req.json();
    question = typeof body?.question === 'string' ? body.question.trim() : '';
    if (Array.isArray(body?.history)) {
      history = body.history
        .filter((item: { role?: string; content?: string }) => item?.role === 'user' || item?.role === 'assistant')
        .slice(-6)
        .map((item: { role: 'user' | 'assistant'; content: string }) => ({
          role: item.role,
          content: String(item.content ?? '').slice(0, 500),
        }));
    }
  } catch {
    return json({ error: 'Send a JSON body with a question' }, 400);
  }
  if (!question) return json({ error: 'Ask a question' }, 400);

  const started = Date.now();
  try {
    const owned = await loadOwnedFinance(auth.supabase, auth.userId);
    const snapshot = buildFinanceSnapshot({ userId: auth.userId, ...owned, source: 'edge' });
    const figures = snapshotForModel(snapshot);
    try {
      const text = await qwenComplete([
        {
          role: 'system',
          content:
            'You are SpendWise AI. Use only the trusted figures. Never invent numbers. Reply with JSON {"reply":"..."}.',
        },
        { role: 'user', content: JSON.stringify(figures) },
        ...history,
        { role: 'user', content: question.slice(0, 500) },
      ]);
      let reply = text;
      try {
        const parsed = extractJsonObject(text) as { reply?: string };
        if (parsed.reply) reply = parsed.reply;
      } catch {
        // Plain text is accepted after validation that it is non-empty.
      }
      logAi('chat', { status: 'ok', durationMs: Date.now() - started, offline: false });
      return json({ reply: reply.slice(0, 2000), offline: false, figures });
    } catch {
      logAi('chat', { status: 'offline', durationMs: Date.now() - started, offline: true });
      return json({
        reply: `The local AI is offline. SpendWise shows ${snapshot.currency} ${snapshot.monthly.spent.toFixed(2)} spent this month.`,
        offline: true,
        figures,
        reason: unreachableReason(readQwenConfig().baseUrl),
      });
    }
  } catch (error) {
    logAi('chat', { status: 'error', durationMs: Date.now() - started });
    return json({ error: error instanceof Error ? error.message : 'Could not answer' }, 400);
  }
});

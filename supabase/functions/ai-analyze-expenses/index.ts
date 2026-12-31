import { corsHeaders } from '../_shared/cors.ts';
import { analyzeExpenses } from '../_shared/finance.ts';
import { logAi } from '../_shared/log.ts';
import { json, loadOwnedFinance, requireUser } from '../_shared/session.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const started = Date.now();
  try {
    const owned = await loadOwnedFinance(auth.supabase, auth.userId);
    const analysis = analyzeExpenses({ userId: auth.userId, ...owned });
    logAi('analyze', { status: 'ok', durationMs: Date.now() - started });
    return json(analysis);
  } catch (error) {
    logAi('analyze', { status: 'error', durationMs: Date.now() - started });
    const message = error instanceof Error ? error.message : 'Could not analyze expenses';
    return json({ error: message }, message.includes('another account') ? 403 : 400);
  }
});

import { corsHeaders } from '../_shared/cors.ts';
import { buildMonthlyAiReport } from '../_shared/finance.ts';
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
    const report = buildMonthlyAiReport({ userId: auth.userId, ...owned });
    logAi('monthly-report', { status: 'ok', durationMs: Date.now() - started });
    return json(report);
  } catch (error) {
    logAi('monthly-report', { status: 'error', durationMs: Date.now() - started });
    const message = error instanceof Error ? error.message : 'Could not build the monthly report';
    return json({ error: message }, message.includes('another account') ? 403 : 400);
  }
});

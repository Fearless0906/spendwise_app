import { corsHeaders } from '../_shared/cors.ts';
import { logAi } from '../_shared/log.ts';
import { qwenHealth, readQwenConfig } from '../_shared/qwen.ts';
import { json, requireUser } from '../_shared/session.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Use GET' }, 405);

  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  const started = Date.now();
  const config = readQwenConfig();
  const health = await qwenHealth(config);
  logAi('health', { status: health.reachable ? 'ok' : 'offline', durationMs: Date.now() - started, offline: !health.reachable });
  return json({
    ok: health.reachable,
    reachable: health.reachable,
    model: health.model,
    reason: health.reason,
    paidFallback: false,
  });
});

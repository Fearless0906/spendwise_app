// Computes SpendWise AI figures under the caller's JWT and RLS.
// This function never calls the phone-local llama.cpp server: Edge runtimes
// cannot reach 127.0.0.1 on the user's device, and the model must not see SQL.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { corsHeaders } from '../_shared/cors.ts';
import { buildFinanceSnapshot, type FinanceCategory, type FinanceTx } from '../_shared/finance.ts';

const HISTORY_DAYS = 400;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Use POST' }, 405);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Sign in to use SpendWise AI' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey) {
    return json({ error: 'Function is missing Supabase configuration' }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = authHeader.replace('Bearer ', '');
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const userId = userData.user?.id;
  if (userError || !userId) {
    return json({ error: 'Sign in to use SpendWise AI' }, 401);
  }

  let action = 'snapshot';
  try {
    const body = await req.json();
    if (body && typeof body.action === 'string') action = body.action;
  } catch {
    // Empty body is treated as a snapshot request.
  }
  if (action !== 'snapshot') {
    return json({ error: 'Unknown action' }, 400);
  }

  const since = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString();
  const [profileResult, categoryResult, transactionResult] = await Promise.all([
    supabase.from('profiles').select('id, currency, monthly_budget, budget_alert').eq('id', userId).single(),
    supabase.from('categories').select('id, name, is_income, user_id'),
    supabase
      .from('transactions')
      .select('id, user_id, category_id, kind, amount, merchant, occurred_at, status')
      .gte('occurred_at', since)
      .order('occurred_at', { ascending: false })
      .limit(2000),
  ]);

  if (profileResult.error || !profileResult.data) {
    return json({ error: profileResult.error?.message ?? 'Profile not found' }, 400);
  }
  if (categoryResult.error) return json({ error: categoryResult.error.message }, 400);
  if (transactionResult.error) return json({ error: transactionResult.error.message }, 400);

  try {
    const snapshot = buildFinanceSnapshot({
      userId,
      profile: {
        id: profileResult.data.id,
        currency: profileResult.data.currency,
        monthly_budget: Number(profileResult.data.monthly_budget),
        budget_alert: Boolean(profileResult.data.budget_alert),
      },
      categories: (categoryResult.data ?? []) as FinanceCategory[],
      transactions: ((transactionResult.data ?? []) as FinanceTx[]).map((tx) => ({
        ...tx,
        amount: Number(tx.amount),
      })),
      source: 'edge',
    });
    return json(snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not compute figures';
    const status = message.includes('another account') || message.includes('signed-in') ? 403 : 500;
    return json({ error: message }, status);
  }
});

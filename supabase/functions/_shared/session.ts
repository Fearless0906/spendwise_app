import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { corsHeaders } from './cors.ts';
import type { FinanceCategory, FinanceProfile, FinanceTx } from './finance.ts';

const HISTORY_DAYS = 400;

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

export async function requireUser(req: Request): Promise<
  | { ok: true; userId: string; supabase: SupabaseClient }
  | { ok: false; response: Response }
> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, response: json({ error: 'Sign in to use SpendWise AI' }, 401) };
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey) {
    return { ok: false, response: json({ error: 'Function is missing Supabase configuration' }, 500) };
  }
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = authHeader.replace('Bearer ', '');
  const { data, error } = await supabase.auth.getUser(token);
  const userId = data.user?.id;
  if (error || !userId) return { ok: false, response: json({ error: 'Sign in to use SpendWise AI' }, 401) };
  return { ok: true, userId, supabase };
}

export async function loadOwnedFinance(supabase: SupabaseClient, userId: string) {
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
  if (profileResult.error || !profileResult.data) throw new Error(profileResult.error?.message ?? 'Profile not found');
  if (categoryResult.error) throw new Error(categoryResult.error.message);
  if (transactionResult.error) throw new Error(transactionResult.error.message);

  const profile: FinanceProfile = {
    id: profileResult.data.id,
    currency: profileResult.data.currency,
    monthly_budget: Number(profileResult.data.monthly_budget),
    budget_alert: Boolean(profileResult.data.budget_alert),
  };
  const categories = (categoryResult.data ?? []) as FinanceCategory[];
  const transactions = ((transactionResult.data ?? []) as FinanceTx[]).map((tx) => ({
    ...tx,
    amount: Number(tx.amount),
  }));
  return { profile, categories, transactions };
}

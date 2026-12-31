import { z } from 'zod';

import { fetchCategories, fetchProfile, fetchTransactions } from '../api';
import { supabase } from '../supabase';
import { buildFinanceSnapshot, type FinanceSnapshot } from './finance';

const money = z.coerce.number();

const periodReportSchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']),
  start: z.string(),
  end: z.string(),
  spent: money,
  income: money,
  net: money,
  budgetForPeriod: money,
  remaining: money,
  dailyAverage: money,
  categories: z.array(
    z.object({
      categoryId: z.string().nullable(),
      name: z.string(),
      total: money,
      share: money,
    }),
  ),
  topMerchants: z.array(z.object({ merchant: z.string(), total: money })),
  transactionCount: z.number(),
});

export const financeSnapshotSchema = z.object({
  source: z.enum(['edge', 'ledger']),
  currency: z.string(),
  generatedAt: z.string(),
  budget: z.object({
    monthlyBudget: money,
    monthSpent: money,
    remaining: money,
    usedRatio: money,
    usedPercent: z.number(),
    warning80: z.boolean(),
    exceeded100: z.boolean(),
    alertsEnabled: z.boolean(),
  }),
  daily: periodReportSchema,
  weekly: periodReportSchema,
  monthly: periodReportSchema,
  unusual: z.array(
    z.object({
      transactionId: z.string(),
      merchant: z.string(),
      amount: money,
      categoryName: z.string(),
      typicalAmount: money,
      reason: z.string(),
    }),
  ),
  monthlyBreakdown: z.array(z.object({ label: z.string(), values: z.array(money) })),
  monthLabels: z.array(z.string()),
});

async function requireUserId() {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('You are signed out');
  return userId;
}

async function snapshotFromLedger(): Promise<FinanceSnapshot> {
  const userId = await requireUserId();
  const [profile, categories, transactions] = await Promise.all([
    fetchProfile(),
    fetchCategories(),
    fetchTransactions(),
  ]);
  return buildFinanceSnapshot({
    userId,
    profile: {
      id: profile.id,
      currency: profile.currency,
      monthly_budget: profile.monthly_budget,
      budget_alert: profile.budget_alert,
    },
    categories,
    transactions,
    source: 'ledger',
  });
}

/** Prefer the Edge Function so figures are computed next to RLS; fall back to the same calculator on ledger rows. */
export async function fetchFinanceSnapshot(): Promise<FinanceSnapshot> {
  await requireUserId();
  const { data, error } = await supabase.functions.invoke('ai-finance', { body: { action: 'snapshot' } });
  if (!error && data) {
    const parsed = financeSnapshotSchema.safeParse(data);
    if (parsed.success) return { ...parsed.data, source: 'edge' };
  }
  return snapshotFromLedger();
}

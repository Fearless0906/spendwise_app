import { useMemo } from 'react';

import { useProfile, useTransactions } from '@/lib/queries';
import { filterRange, monthRange, total } from '@/lib/stats';

export function useBudgetStatus() {
  const { data: profile } = useProfile();
  const { data: transactions } = useTransactions();
  return useMemo(() => {
    if (!profile || !transactions) return null;
    const spent = total(filterRange(transactions, monthRange()), 'expense');
    const budget = profile.monthly_budget;
    return {
      budget,
      spent,
      remaining: budget - spent,
      ratio: budget > 0 ? spent / budget : 0,
      currency: profile.currency,
      alertsOn: profile.budget_alert,
    };
  }, [profile, transactions]);
}

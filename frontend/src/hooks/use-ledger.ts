import { useMemo } from 'react';

import { DEFAULT_CURRENCY } from '@/lib/format';
import { useCategories, useProfile, useTransactions, useWallets } from '@/lib/queries';

/** Everything the main screens read, plus lookups; `isLoading` until all four queries resolve. */
export function useLedger() {
  const profile = useProfile();
  const wallets = useWallets();
  const categories = useCategories();
  const transactions = useTransactions();

  const lookups = useMemo(
    () => ({
      category: new Map((categories.data ?? []).map((c) => [c.id, c])),
      wallet: new Map((wallets.data ?? []).map((w) => [w.id, w])),
    }),
    [categories.data, wallets.data],
  );

  const queries = [profile, wallets, categories, transactions];
  const error = queries.find((q) => q.error)?.error ?? null;

  return {
    profile: profile.data,
    wallets: wallets.data ?? [],
    categories: categories.data ?? [],
    transactions: transactions.data ?? [],
    currency: profile.data?.currency ?? DEFAULT_CURRENCY,
    totalBalance: (wallets.data ?? []).reduce((sum, w) => sum + w.balance, 0),
    lookups,
    isLoading: queries.some((q) => q.isPending),
    isRefetching: queries.some((q) => q.isRefetching),
    error,
    refetch: () => Promise.all(queries.map((q) => q.refetch())),
  };
}

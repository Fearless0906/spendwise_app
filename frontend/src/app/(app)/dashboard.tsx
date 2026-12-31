import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { GreetingAppBar } from '@/components/app-bar';
import { TransactionRow, WalletRow } from '@/components/ledger-rows';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { LinkButton } from '@/components/ui/button';
import { ProgressRing, Sparkline } from '@/components/ui/charts';
import { Badge, Card, Chip, ChipRow, Dot, EmptyState, ListCard, ProgressBar, SectionHeader } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { firstName, formatMoney, formatMonth, formatPercent, formatRelative } from '@/lib/format';
import { suggestedQuestions } from '@/lib/ai/language';
import { useAiSettings } from '@/hooks/use-ai';
import { useTransfers } from '@/lib/queries';
import {
  balanceTrend,
  bucketedSpending,
  daysLeftInMonth,
  filterRange,
  monthRange,
  percentChange,
  spendingByCategory,
  total,
} from '@/lib/stats';
import { useAuth, saveRememberedAccount } from '@/providers/auth-provider';
import { useColors } from '@/providers/theme-provider';

const rankTones = ['primary', 'secondary', 'tertiary'] as const;

function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardScreen() {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const ledger = useLedger();
  const { profile, wallets, categories, transactions, currency, totalBalance, lookups } = ledger;
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const transfers = useTransfers();
  const aiSettings = useAiSettings();

  const name = profile?.full_name || session?.user.email?.split('@')[0] || 'there';

  useEffect(() => {
    if (!profile || ledger.isLoading || !session?.user.email) return;
    saveRememberedAccount({ name, email: session.user.email, balance: totalBalance, currency });
  }, [profile, ledger.isLoading, session?.user.email, name, totalBalance, currency]);

  const stats = useMemo(() => {
    const thisMonth = monthRange();
    const lastMonth = monthRange(new Date(), -1);
    const monthTx = filterRange(transactions, thisMonth);
    const matchesFilter = (tx: (typeof transactions)[number]) => !categoryFilter || tx.category_id === categoryFilter;
    const filteredMonthTx = monthTx.filter(matchesFilter);
    const spent = total(filteredMonthTx, 'expense');
    const lastSpent = total(filterRange(transactions, lastMonth).filter(matchesFilter), 'expense');
    const netThisMonth = total(monthTx, 'income') - total(monthTx, 'expense');
    const budget = profile?.monthly_budget ?? 0;
    const goal = profile?.balance_goal ?? 0;
    const elapsed = { start: thisMonth.start, end: new Date() };
    const topCategories = spendingByCategory(monthTx, categories).slice(0, 3);
    const chipCategories =
      topCategories.length >= 3
        ? topCategories.map((c) => c.category).filter((c) => c !== null)
        : categories.filter((c) => !c.is_income).slice(0, 3);
    return {
      spent,
      budget,
      goal,
      spentChange: percentChange(spent, lastSpent),
      balanceChange: percentChange(totalBalance, totalBalance - netThisMonth),
      budgetUsed: budget > 0 ? spent / budget : 0,
      totalSpentRatio: budget > 0 ? total(monthTx, 'expense') / budget : 0,
      remaining: budget - total(monthTx, 'expense'),
      goalRatio: goal > 0 ? totalBalance / goal : 0,
      balanceLine: balanceTrend(transactions, totalBalance, elapsed, 6),
      weeklySpend: bucketedSpending(transactions, thisMonth, 5, matchesFilter),
      cumulativeSpend: bucketedSpending(transactions, thisMonth, 5).reduce<number[]>(
        (acc, v) => [...acc, (acc.at(-1) ?? 0) + v],
        [],
      ),
      topCategories,
      chipCategories,
      monthCount: filteredMonthTx.length,
      recent: transactions.filter(matchesFilter).slice(0, 5),
    };
  }, [transactions, categories, profile, totalBalance, categoryFilter]);

  const activity = useMemo(() => {
    const walletName = (id: string) => lookups.wallet.get(id)?.name ?? 'a wallet';
    const items = [
      ...transactions.slice(0, 4).map((tx) => ({
        id: tx.id,
        at: tx.occurred_at,
        verb: tx.kind === 'income' ? 'received' : 'spent',
        amount: tx.amount,
        rest: `${tx.kind === 'income' ? 'from' : 'at'} ${tx.merchant}`,
      })),
      ...(transfers.data ?? []).slice(0, 4).map((transfer) => ({
        id: transfer.id,
        at: transfer.occurred_at,
        verb: 'moved',
        amount: transfer.amount,
        rest: `from ${walletName(transfer.from_wallet_id)} to ${walletName(transfer.to_wallet_id)}`,
      })),
    ];
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4);
  }, [transactions, transfers.data, lookups]);

  const header = <GreetingAppBar name={name} avatarPath={profile?.avatar_url} greeting={greetingFor()} onAvatarPress={() => router.navigate('/settings')} />;

  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState layout="dashboard" />}
      </Screen>
    );
  }

  return (
    <View className="flex-1">
      <Screen header={header} refreshing={ledger.isRefetching} onRefresh={ledger.refetch}>
        <View accessibilityLabel="Category filter">
          <ChipRow>
            <Chip label="All Categories" selected={!categoryFilter} onPress={() => setCategoryFilter(null)} />
            {stats.chipCategories.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                selected={categoryFilter === category.id}
                onPress={() => setCategoryFilter(category.id)}
              />
            ))}
          </ChipRow>
        </View>

        <Card className="gap-md p-lg">
          <View className="flex-row items-center justify-between">
            <View className="min-w-0 flex-1">
              <Text variant="title-lg">SpendWise AI</Text>
              <Text variant="body-sm" className="text-ink-2">
                Your Personal Financial Assistant
              </Text>
            </View>
            <LinkButton label="Open" trailingIcon="chevron_right" onPress={() => router.navigate('/ai')} />
          </View>
          <ChipRow>
            {suggestedQuestions[aiSettings.data?.language ?? 'en'].slice(0, 3).map((question) => (
              <Chip key={question} label={question} selected={false} onPress={() => router.navigate('/ai')} />
            ))}
          </ChipRow>
        </Card>

        <View accessibilityLabel="Financial overview" className="gap-md">
          <Card className="gap-sm p-lg">
            <View className="flex-row items-center justify-between gap-sm">
              <Text variant="label-md" className="text-ink-2">
                Current Balance
              </Text>
              <Badge label={formatPercent(stats.balanceChange, { signed: true })} tone="soft" />
            </View>
            <AnimatedNumber variant="display-lg-mobile" numberOfLines={1} adjustsFontSizeToFit value={totalBalance} format={(v) => formatMoney(v, currency)} />
            <View className="flex-row items-end justify-between gap-md">
              <Text variant="body-sm" numeric className="flex-1 text-ink-2">
                vs last month · {formatMoney(stats.goal, currency)} goal
              </Text>
              <Sparkline values={stats.balanceLine} color={colors.primary} width={80} height={36} strokeWidth={2.5} />
            </View>
            <View className="gap-xs pt-xs">
              <ProgressBar value={stats.goalRatio} />
              <View className="flex-row justify-between">
                <Text variant="label-sm" className="text-ink-2">
                  Goal progress
                </Text>
                <Text variant="label-sm" numeric>
                  {Math.round(Math.min(stats.goalRatio, 1) * 100)}%
                </Text>
              </View>
            </View>
          </Card>

          <View className="flex-row gap-md">
            <Card className="flex-1 justify-between gap-sm p-md">
              <View className="flex-row items-center justify-between gap-xs">
                <Text variant="label-sm" className="shrink text-ink-2">
                  Monthly Budget
                </Text>
                <Badge
                  label={formatPercent(stats.budget ? (stats.remaining / stats.budget) * 100 : 0, { digits: 0 })}
                  tone={stats.remaining < 0 ? 'warning' : 'soft'}
                />
              </View>
              <View>
                <AnimatedNumber variant="title-lg" numberOfLines={1} adjustsFontSizeToFit value={stats.budget} format={(v) => formatMoney(v, currency)} />
                <Text variant="body-sm" numeric className="text-ink-2">
                  {daysLeftInMonth()} days left
                </Text>
              </View>
              <Sparkline values={stats.cumulativeSpend} color={colors.secondary} fill />
              <View className="gap-xs">
                <ProgressBar value={stats.totalSpentRatio} tone="secondary" height={6} />
                <Text variant="label-sm" numeric className="text-ink-2">
                  {formatMoney(stats.budget, currency)} limit · {Math.round(stats.totalSpentRatio * 100)}%
                </Text>
              </View>
            </Card>

            <Card className="flex-1 justify-between gap-sm p-md">
              <View className="flex-row items-center justify-between gap-xs">
                <Text variant="label-sm" className="shrink text-ink-2">
                  Total Spending
                </Text>
                <Badge label={formatPercent(stats.spentChange, { signed: true })} tone={stats.spentChange > 0 ? 'warning' : 'soft'} />
              </View>
              <View>
                <AnimatedNumber variant="title-lg" numberOfLines={1} adjustsFontSizeToFit value={stats.spent} format={(v) => formatMoney(v, currency)} />
                <Text variant="body-sm" className="text-ink-2">
                  vs last month
                </Text>
              </View>
              <Sparkline values={stats.weeklySpend} color={colors.tertiary} fill />
              <View className="gap-xs">
                <ProgressBar value={stats.budgetUsed} tone={stats.budgetUsed > 1 ? 'danger' : 'tertiary'} height={6} />
                <Text variant="label-sm" numeric className="text-ink-2">
                  {formatMoney(stats.budget, currency)} budget · {Math.round(stats.budgetUsed * 100)}%
                </Text>
              </View>
            </Card>
          </View>
        </View>

        <Card className="gap-md p-lg">
          <View className="flex-row items-center justify-between">
            <View>
              <Text variant="title-lg">Monthly Spending Summary</Text>
              <Text variant="body-sm" className="text-ink-2">
                {formatMonth(new Date())}
              </Text>
            </View>
            <LinkButton label="Details" onPress={() => router.navigate('/reports')} />
          </View>
          <View className="flex-row items-center gap-lg py-sm">
            <ProgressRing value={stats.budgetUsed} label="used" />
            <View className="min-w-0 flex-1 gap-sm">
              <View>
                <AnimatedNumber variant="headline-md" numberOfLines={1} adjustsFontSizeToFit value={stats.spent} format={(v) => formatMoney(v, currency)} />
                <Text variant="body-sm" numeric className="text-ink-2">
                  {Math.round(stats.budgetUsed * 100)}% of {formatMoney(stats.budget, currency)} budget used
                </Text>
              </View>
              <View className="gap-xs">
                {stats.topCategories.length === 0 ? (
                  <Text variant="body-sm" className="text-ink-2">
                    No spending yet this month
                  </Text>
                ) : (
                  stats.topCategories.map((entry, index) => (
                    <View key={entry.category?.id ?? 'none'} className="flex-row items-center justify-between gap-sm">
                      <View className="min-w-0 flex-1 flex-row items-center gap-xs">
                        <Dot tone={rankTones[index] ?? 'neutral'} />
                        <Text variant="body-sm" numberOfLines={1} className="shrink">
                          {entry.category?.name ?? 'Uncategorized'}
                        </Text>
                      </View>
                      <Text variant="label-sm" numeric>
                        {formatMoney(entry.total, currency)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          </View>
        </Card>

        <View className="gap-md">
          <SectionHeader
            title="Active Wallets"
            count={wallets.length}
            action={<LinkButton label="Manage" trailingIcon="chevron_right" onPress={() => router.navigate('/wallets')} />}
          />
          <ListCard>
            {wallets.map((wallet) => (
              <WalletRow key={wallet.id} wallet={wallet} currency={currency} />
            ))}
          </ListCard>
        </View>

        <View className="gap-md">
          <SectionHeader
            title="Recent Transactions"
            count={stats.monthCount}
            action={<LinkButton label="See all" trailingIcon="chevron_right" onPress={() => router.navigate('/history')} />}
          />
          {stats.recent.length === 0 ? (
            <Card>
              <EmptyState icon="receipt_long" title="No transactions yet" body="Tap the + button to log your first purchase." />
            </Card>
          ) : (
            <ListCard>
              {stats.recent.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  category={tx.category_id ? lookups.category.get(tx.category_id) : undefined}
                  wallet={lookups.wallet.get(tx.wallet_id)}
                  currency={currency}
                  onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: tx.id } })}
                />
              ))}
            </ListCard>
          )}
        </View>

        {activity.length > 0 && (
          <View className="gap-md">
            <Text variant="title-lg">Activity Timeline</Text>
            <Card className="gap-lg p-lg">
              {activity.map((item, index) => (
                <View key={item.id} className="flex-row items-start gap-md">
                  <View className="mt-1.5">
                    <Dot tone={rankTones[index % 3]!} />
                  </View>
                  <View className="flex-1 flex-row items-baseline justify-between gap-sm">
                    <Text variant="body-md" className="flex-1">
                      {firstName(name)} {item.verb}{' '}
                      <Text variant="body-md-strong" numeric>
                        {formatMoney(item.amount, currency)}
                      </Text>{' '}
                      {item.rest}
                    </Text>
                    <Text variant="label-sm" className="text-ink-2">
                      {formatRelative(item.at)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}
      </Screen>
    </View>
  );
}

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { TitleAppBar } from '@/components/app-bar';
import { TransactionRow } from '@/components/ledger-rows';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { Icon, type IconName } from '@/components/ui/icon';
import { Card, Chip, ChipRow, EmptyState, ListCard } from '@/components/ui/primitives';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { shareExport, toCsv, toJson } from '@/lib/export';
import { formatMoney, formatMonth, formatPercent } from '@/lib/format';
import type { Transaction } from '@/lib/schemas';
import { filterRange, monthRange, percentChange, total, type DateRange } from '@/lib/stats';
import { useColors } from '@/providers/theme-provider';

type Sort = 'newest' | 'oldest' | 'highest' | 'lowest';
const sortLabels: Record<Sort, string> = {
  newest: 'Newest First',
  oldest: 'Oldest First',
  highest: 'Highest Amount',
  lowest: 'Lowest Amount',
};
const sortOrder: Sort[] = ['newest', 'oldest', 'highest', 'lowest'];

type Period = 'this-month' | 'last-month' | 'all';
type KindFilter = 'all' | 'expense' | 'income';

function ToolbarButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-xs rounded-full border border-line bg-surface px-md py-sm active:bg-primary-soft"
    >
      <Icon name={icon} size={16} color="ink-2" />
      <Text variant="label-sm" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function HistoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const toast = useToast();
  const ledger = useLedger();
  const { transactions, wallets, categories, currency, lookups, profile } = ledger;

  const [search, setSearch] = useState('');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('newest');
  const [period, setPeriod] = useState<Period>('this-month');
  const [kind, setKind] = useState<KindFilter>('all');
  const [walletSheet, setWalletSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);

  const range = useMemo<DateRange | null>(
    () => (period === 'this-month' ? monthRange() : period === 'last-month' ? monthRange(new Date(), -1) : null),
    [period],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = (range ? filterRange(transactions, range) : transactions).filter((tx) => {
      if (walletId && tx.wallet_id !== walletId) return false;
      if (categoryId && tx.category_id !== categoryId) return false;
      if (kind !== 'all' && tx.kind !== kind) return false;
      if (!query) return true;
      const categoryName = tx.category_id ? (lookups.category.get(tx.category_id)?.name ?? '') : '';
      return tx.merchant.toLowerCase().includes(query) || categoryName.toLowerCase().includes(query);
    });
    const byDate = (a: Transaction, b: Transaction) => a.occurred_at.localeCompare(b.occurred_at);
    const sorters: Record<Sort, (a: Transaction, b: Transaction) => number> = {
      newest: (a, b) => byDate(b, a),
      oldest: byDate,
      highest: (a, b) => b.amount - a.amount,
      lowest: (a, b) => a.amount - b.amount,
    };
    return [...list].sort(sorters[sort]);
  }, [transactions, range, walletId, categoryId, kind, search, sort, lookups]);

  const monthly = useMemo(() => {
    const current = filterRange(transactions, monthRange());
    const previous = filterRange(transactions, monthRange(new Date(), -1));
    const spending = total(current, 'expense');
    const income = total(current, 'income');
    return {
      spending,
      income,
      spendingChange: percentChange(spending, total(previous, 'expense')),
      incomeChange: percentChange(income, total(previous, 'income')),
    };
  }, [transactions]);

  const walletLabel = walletId ? (lookups.wallet.get(walletId)?.name ?? 'Wallet') : 'All Wallets';
  const periodLabel =
    period === 'all' ? 'All Time' : formatMonth(period === 'this-month' ? new Date() : monthRange(new Date(), -1).start);

  const exportVisible = async () => {
    if (visible.length === 0) return toast.show('Nothing to export');
    const format = profile?.export_format ?? 'csv';
    const lookupsArg = { categories, wallets };
    const contents = format === 'csv' ? toCsv(visible, lookupsArg) : toJson(visible, lookupsArg);
    try {
      await shareExport(`spendwise-history.${format}`, contents, format);
      toast.show(`Exported ${visible.length} transactions as ${format.toUpperCase()}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not export');
    }
  };

  const header = <TitleAppBar title="History" />;
  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState layout="history" />}
      </Screen>
    );
  }

  return (
    <Screen header={header} contentClassName="gap-xl" refreshing={ledger.isRefetching} onRefresh={ledger.refetch}>
      <View className="flex-row items-center gap-sm rounded-full border border-line bg-surface-2 px-lg py-xs">
        <Icon name="search" size={18} color="ink-2" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search merchant or category"
          placeholderTextColor={colors['ink-2']}
          className="min-w-0 flex-1 py-sm font-regular text-body-sm text-ink"
          style={{ outlineStyle: 'none' } as object}
          accessibilityLabel="Search transactions"
          returnKeyType="search"
        />
      </View>

      <View accessibilityLabel="Filter and sort" className="gap-sm">
        <ChipRow>
          <Chip size="md" label="All" selected={!categoryId} onPress={() => setCategoryId(null)} />
          {categories.map((category) => (
            <Chip
              key={category.id}
              size="md"
              label={category.name}
              selected={categoryId === category.id}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </ChipRow>
        <View className="flex-row flex-wrap items-center gap-sm">
          <ToolbarButton icon="account_balance_wallet" label={walletLabel} onPress={() => setWalletSheet(true)} />
          <ToolbarButton
            icon="sort"
            label={sortLabels[sort]}
            onPress={() => setSort(sortOrder[(sortOrder.indexOf(sort) + 1) % sortOrder.length]!)}
          />
          <ToolbarButton icon="tune" label="Filter" onPress={() => setFilterSheet(true)} />
        </View>
      </View>

      <View className="flex-row items-center justify-between gap-sm">
        <Text variant="body-sm" numeric className="min-w-0 flex-1 text-ink-2">
          {visible.length} transactions · {periodLabel}
        </Text>
        <ToolbarButton icon="download" label="Export" onPress={exportVisible} />
      </View>

      <View className="flex-row gap-md">
        <Card className="flex-1 gap-xs p-md">
          <Text variant="label-sm" className="text-ink-2">
            Monthly Spending
          </Text>
          <AnimatedNumber variant="headline-md" numberOfLines={1} adjustsFontSizeToFit value={monthly.spending} format={(v) => formatMoney(v, currency)} />
          <Text variant="body-sm" numeric className="text-ink-2">
            {formatPercent(monthly.spendingChange, { signed: true, digits: 0 })} vs last month
          </Text>
          <Text variant="label-sm" numeric className="text-ink-2">
            of {formatMoney(profile?.monthly_budget ?? 0, currency)} budget
          </Text>
        </Card>
        <Card className="flex-1 gap-xs p-md">
          <Text variant="label-sm" className="text-ink-2">
            Monthly Income
          </Text>
          <AnimatedNumber variant="headline-md" numberOfLines={1} adjustsFontSizeToFit className="text-on-primary-soft" value={monthly.income} format={(v) => formatMoney(v, currency)} />
          <Text variant="body-sm" numeric className="text-ink-2">
            {formatPercent(monthly.incomeChange, { signed: true, digits: 0 })} vs last month
          </Text>
          <Text variant="label-sm" className={monthly.income >= monthly.spending ? 'text-on-primary-soft' : 'text-danger'}>
            {monthly.income >= monthly.spending ? 'net positive' : 'net negative'}
          </Text>
        </Card>
      </View>

      {visible.length === 0 ? (
        <Card>
          <EmptyState icon="search_off" title="No matching transactions" body="Try another category, wallet or search term." />
        </Card>
      ) : (
        <ListCard>
          {visible.map((tx) => (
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

      <Sheet visible={walletSheet} title="Wallets" onClose={() => setWalletSheet(false)}>
        <SheetOption
          label={`All Wallets (${wallets.length})`}
          selected={!walletId}
          onPress={() => {
            setWalletId(null);
            setWalletSheet(false);
          }}
        />
        {wallets.map((wallet) => (
          <SheetOption
            key={wallet.id}
            label={`${wallet.emoji}  ${wallet.name}`}
            description={formatMoney(wallet.balance, currency)}
            selected={walletId === wallet.id}
            onPress={() => {
              setWalletId(wallet.id);
              setWalletSheet(false);
            }}
          />
        ))}
      </Sheet>

      <Sheet visible={filterSheet} title="Filter" onClose={() => setFilterSheet(false)}>
        <Text variant="label-md" className="text-ink-2">
          PERIOD
        </Text>
        {(
          [
            ['this-month', `This Month · ${formatMonth(new Date())}`],
            ['last-month', `Last Month · ${formatMonth(monthRange(new Date(), -1).start)}`],
            ['all', 'All Time'],
          ] as const
        ).map(([value, label]) => (
          <SheetOption key={value} label={label} selected={period === value} onPress={() => setPeriod(value)} />
        ))}
        <Text variant="label-md" className="pt-sm text-ink-2">
          TYPE
        </Text>
        {(
          [
            ['all', 'Expenses & Income'],
            ['expense', 'Expenses only'],
            ['income', 'Income only'],
          ] as const
        ).map(([value, label]) => (
          <SheetOption key={value} label={label} selected={kind === value} onPress={() => setKind(value)} />
        ))}
      </Sheet>
    </Screen>
  );
}

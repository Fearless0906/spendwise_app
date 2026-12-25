import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { TitleAppBar } from '@/components/app-bar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Card, Checkbox, Chip, EmptyState } from '@/components/ui/primitives';
import { Sheet, SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { cn } from '@/lib/cn';
import { shareExport, toCsv, toJson } from '@/lib/export';
import { formatDate, formatMoney, formatMonth, formatPercent } from '@/lib/format';
import type { Transaction } from '@/lib/schemas';
import { filterRange, monthRange, percentChange, total, type DateRange } from '@/lib/stats';
import { colors } from '@/theme/colors';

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

const columns = [
  { key: 'merchant', label: 'Transaction', width: 168 },
  { key: 'category', label: 'Category', width: 132 },
  { key: 'wallet', label: 'Wallet', width: 112 },
  { key: 'date', label: 'Date', width: 104 },
  { key: 'amount', label: 'Amount', width: 104 },
] as const;

export default function HistoryScreen() {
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
  const [selectAll, setSelectAll] = useState(false);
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

  const walletLabel = walletId ? (lookups.wallet.get(walletId)?.name ?? 'Wallet') : `All Wallets (${wallets.length})`;
  const categoryLabel = categoryId ? (lookups.category.get(categoryId)?.name ?? 'Category') : 'All Categories';
  const periodLabel =
    period === 'all' ? 'All Time' : formatMonth(period === 'this-month' ? new Date() : monthRange(new Date(), -1).start);

  const exportSelected = async () => {
    if (!selectAll) return toast.show('Tick the checkbox to select these transactions first');
    if (visible.length === 0) return toast.show('Nothing to export');
    const format = profile?.export_format ?? 'csv';
    const lookupsArg = { categories, wallets };
    const contents = format === 'csv' ? toCsv(visible, lookupsArg) : toJson(visible, lookupsArg);
    await shareExport(`spendwise-history.${format}`, contents, format);
    toast.show(`Exported ${visible.length} transactions as ${format.toUpperCase()}`);
  };

  const header = <TitleAppBar title="History" />;
  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  return (
    <Screen header={header} contentClassName="gap-xl" refreshing={ledger.isRefetching} onRefresh={ledger.refetch}>
      <View
        accessibilityLabel="Search transactions"
        className="flex-row items-center gap-sm rounded-full border border-line bg-surface-2 px-md py-xs"
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setWalletSheet(true)}
          className="flex-row items-center gap-xs rounded-full border border-line bg-surface px-sm py-xs"
        >
          <Text variant="label-sm">{walletLabel}</Text>
          <Icon name="expand-more" size={16} />
        </Pressable>
        <View className="min-w-0 flex-1 flex-row items-center gap-xs">
          <Icon name="search" size={18} color="ink-2" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search transactions by merchant or category"
            placeholderTextColor={colors['ink-2']}
            className="flex-1 py-xs font-regular text-body-sm text-ink"
            style={{ outlineStyle: 'none' } as object}
            accessibilityLabel="Search transactions"
            returnKeyType="search"
          />
        </View>
      </View>

      <View accessibilityLabel="Filter and sort" className="flex-row items-center gap-sm">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1" contentContainerClassName="gap-sm pb-xs">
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
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sort: ${sortLabels[sort]}`}
          onPress={() => setSort(sortOrder[(sortOrder.indexOf(sort) + 1) % sortOrder.length]!)}
          className="mb-xs flex-row items-center gap-xs rounded-full border border-line bg-surface px-md py-sm"
        >
          <Icon name="sort" size={16} color="ink-2" />
          <Text variant="label-sm">{sortLabels[sort]}</Text>
        </Pressable>
      </View>

      <View className="gap-sm rounded-lg border border-line bg-surface-2 p-md">
        <View className="flex-row items-center justify-between gap-sm">
          <View className="flex-1 flex-row items-center gap-sm">
            <Checkbox checked={selectAll} onChange={setSelectAll} accessibilityLabel="Select all visible transactions" />
            <Text variant="label-md" className="shrink">
              {categoryLabel} · {periodLabel}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={exportSelected}
            className={cn(
              'flex-row items-center gap-xs rounded-full border border-line bg-surface px-md py-xs active:bg-primary-soft',
              !selectAll && 'opacity-60',
            )}
          >
            <Icon name="download" size={16} />
            <Text variant="label-sm">Export Selected</Text>
          </Pressable>
        </View>
        <View className="flex-row items-center justify-between gap-sm">
          <Text variant="body-sm" numeric className="text-ink-2">
            {visible.length} transactions · {walletId ? walletLabel : 'All Wallets'}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => setFilterSheet(true)} className="flex-row items-center gap-xs" hitSlop={8}>
            <Icon name="tune" size={16} />
            <Text variant="label-sm">Filter</Text>
          </Pressable>
        </View>
      </View>

      <View className="flex-row gap-md">
        <Card className="flex-1 gap-xs p-md">
          <Text variant="label-sm" className="text-ink-2">
            Monthly Spending
          </Text>
          <Text variant="headline-md" numeric>
            {formatMoney(monthly.spending, currency)}
          </Text>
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
          <Text variant="headline-md" numeric className="text-on-primary-soft">
            {formatMoney(monthly.income, currency)}
          </Text>
          <Text variant="body-sm" numeric className="text-ink-2">
            {formatPercent(monthly.incomeChange, { signed: true, digits: 0 })} vs last month
          </Text>
          <Text variant="label-sm" className={monthly.income >= monthly.spending ? 'text-on-primary-soft' : 'text-danger'}>
            {monthly.income >= monthly.spending ? 'net positive' : 'net negative'}
          </Text>
        </Card>
      </View>

      <View accessibilityLabel="Transaction history table" className="overflow-hidden rounded-lg border border-line bg-surface">
        {visible.length === 0 ? (
          <EmptyState icon="search-off" title="No matching transactions" body="Try another category, wallet or search term." />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View className="flex-row border-b border-line bg-surface-2">
                {columns.map((column) => (
                  <Text
                    key={column.key}
                    variant="label-md"
                    className={cn('px-md py-md text-ink-2', column.key === 'amount' && 'text-right')}
                    style={{ width: column.width }}
                  >
                    {column.label}
                  </Text>
                ))}
              </View>
              {visible.map((tx, index) => {
                const category = tx.category_id ? lookups.category.get(tx.category_id) : undefined;
                const income = tx.kind === 'income';
                return (
                  <Pressable
                    key={tx.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${tx.merchant}, ${formatDate(tx.occurred_at)}`}
                    onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: tx.id } })}
                    className={cn(
                      'flex-row items-center active:bg-surface-2/60',
                      index > 0 && 'border-t border-line',
                      income && 'bg-primary-soft/50',
                      tx.status === 'pending' && 'bg-surface-2/40',
                    )}
                  >
                    <Text variant="body-sm" numberOfLines={1} className="px-md py-md" style={{ width: columns[0].width }}>
                      {tx.merchant}
                    </Text>
                    <View className="px-md py-md" style={{ width: columns[1].width }}>
                      <View className={cn('self-start rounded-full px-sm py-0.5', income ? 'bg-primary-soft' : 'bg-surface-2')}>
                        <Text variant="label-sm" numberOfLines={1} className={income ? 'text-on-primary-soft' : 'text-ink-2'}>
                          {category?.name ?? 'Uncategorized'}
                        </Text>
                      </View>
                    </View>
                    <Text variant="body-sm" numberOfLines={1} className="px-md py-md text-ink-2" style={{ width: columns[2].width }}>
                      {lookups.wallet.get(tx.wallet_id)?.name ?? '—'}
                    </Text>
                    <Text variant="body-sm" numeric className="px-md py-md text-ink-2" style={{ width: columns[3].width }}>
                      {formatDate(tx.occurred_at)}
                    </Text>
                    <Text
                      variant="label-md"
                      numeric
                      className={cn('px-md py-md text-right', income ? 'text-on-primary-soft' : 'text-ink')}
                      style={{ width: columns[4].width }}
                    >
                      {income ? formatMoney(tx.amount, currency, { signed: true }) : formatMoney(-tx.amount, currency)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>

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

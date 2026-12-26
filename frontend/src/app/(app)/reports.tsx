import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { TitleAppBar } from '@/components/app-bar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { IconButton } from '@/components/ui/button';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { LineChart, Sparkline } from '@/components/ui/charts';
import { Badge, Card, Chip, ChipRow, Dot, EmptyState, ProgressBar } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { shareExport, toCsv, toJson } from '@/lib/export';
import { formatMoney, formatMonth, formatPercent, formatShortDate } from '@/lib/format';
import {
  bucketedSpending,
  daysInRange,
  filterRange,
  percentChange,
  quarterLabel,
  spendingByCategory,
  timeframeLabels,
  timeframeRanges,
  total,
  type Timeframe,
} from '@/lib/stats';
import { useColors } from '@/providers/theme-provider';

const tones = ['primary', 'secondary', 'tertiary'] as const;

function StatTile({
  label,
  delta,
  value,
  format,
  caption,
  footnote,
  values,
  color,
  highlight,
}: {
  label: string;
  delta: string;
  value: number;
  format: (value: number) => string;
  caption: string;
  footnote: string;
  values: number[];
  color: string;
  highlight?: boolean;
}) {
  return (
    <Card className="flex-1 justify-between gap-sm p-md">
      <View className="gap-xs">
        <Text variant="label-sm" className="text-ink-2">
          {label}
        </Text>
        <Badge label={delta} tone="soft" />
      </View>
      <View>
        <AnimatedNumber
          variant="headline-md"
          numberOfLines={1}
          adjustsFontSizeToFit
          className={highlight ? 'text-on-primary-soft' : 'text-ink'}
          value={value}
          format={format}
        />
        <Text variant="body-sm" className="text-ink-2">
          {caption}
        </Text>
      </View>
      <Sparkline values={values} color={color} fill />
      <Text variant="label-sm" numeric className="text-ink-2">
        {footnote}
      </Text>
    </Card>
  );
}

export default function ReportsScreen() {
  const colors = useColors();
  const toast = useToast();
  const ledger = useLedger();
  const { transactions, categories, wallets, currency, profile } = ledger;
  const [timeframe, setTimeframe] = useState<Timeframe>('month');

  const report = useMemo(() => {
    const { current, previous } = timeframeRanges(timeframe);
    const currentTx = filterRange(transactions, current);
    const previousTx = filterRange(transactions, previous);
    const spent = total(currentTx, 'expense');
    const prevSpent = total(previousTx, 'expense');
    const income = total(currentTx, 'income');
    const prevIncome = total(previousTx, 'income');
    const months = Math.max(1, Math.round((current.end.getTime() - current.start.getTime()) / (30.4 * 86_400_000)));
    const budget = (profile?.monthly_budget ?? 0) * months;
    const remaining = budget - spent;
    const prevRemaining = budget - prevSpent;
    const days = daysInRange(current);
    const prevDays = daysInRange(previous, previous.end);
    const dailyAverage = spent / days;
    const savingsRate = income > 0 ? ((income - spent) / income) * 100 : 0;
    const prevSavingsRate = prevIncome > 0 ? ((prevIncome - prevSpent) / prevIncome) * 100 : 0;
    const buckets = timeframe === 'month' || timeframe === '30d' ? 4 : timeframe === 'quarter' ? 3 : Math.max(2, new Date().getMonth() + 1);
    const breakdown = spendingByCategory(currentTx, categories);
    const top = breakdown.slice(0, 3);
    const seriesColors = [colors.primary, colors.secondary, colors.tertiary];
    const series = top.map((entry, index) => ({
      label: entry.category?.name ?? 'Uncategorized',
      color: seriesColors[index]!,
      values: bucketedSpending(transactions, current, buckets, (tx) => tx.category_id === (entry.category?.id ?? null)),
    }));
    const xLabels = Array.from({ length: buckets }, (_, i) =>
      timeframe === 'month' || timeframe === '30d' ? `W${i + 1}` : timeframe === 'quarter' ? `M${i + 1}` : String(i + 1),
    );
    const vs = timeframe === 'month' ? `vs ${formatMonth(previous.start).slice(0, 3).toLowerCase()}` : 'vs prev';
    return {
      current,
      currentTx,
      spent,
      remaining,
      budget,
      dailyAverage,
      savingsRate,
      days,
      vs,
      deltas: {
        spent: percentChange(spent, prevSpent),
        remaining: percentChange(remaining, prevRemaining),
        daily: percentChange(dailyAverage, prevSpent / prevDays),
        savings: savingsRate - prevSavingsRate,
      },
      spark: {
        spent: bucketedSpending(transactions, current, 6),
        remaining: bucketedSpending(transactions, current, 6).reduce<number[]>(
          (acc, v) => [...acc, (acc.at(-1) ?? budget) - v],
          [],
        ),
        daily: bucketedSpending(transactions, current, 6).map((v) => v / Math.max(1, days / 6)),
      },
      series,
      xLabels,
      breakdown: top,
      categoryCount: breakdown.length,
    };
  }, [timeframe, transactions, categories, profile?.monthly_budget, colors]);

  const periodLabel =
    timeframe === 'month'
      ? formatMonth(new Date())
      : timeframe === 'quarter'
        ? quarterLabel()
        : `${formatShortDate(report.current.start)} – ${formatShortDate(new Date())}`;

  const exportReport = async () => {
    const format = profile?.export_format ?? 'csv';
    const lookups = { categories, wallets };
    const contents = format === 'csv' ? toCsv(report.currentTx, lookups) : toJson(report.currentTx, lookups);
    try {
      await shareExport(`spendwise-report-${timeframe}.${format}`, contents, format);
      toast.show(`${format.toUpperCase()} report ready for ${periodLabel}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not export');
    }
  };

  const header = <TitleAppBar title="Reports" />;
  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState layout="reports" />}
      </Screen>
    );
  }

  const chips: { key: Timeframe; label: string }[] = [
    { key: 'month', label: timeframeLabels.month },
    { key: '30d', label: timeframeLabels['30d'] },
    { key: 'quarter', label: quarterLabel() },
    { key: 'ytd', label: timeframeLabels.ytd },
  ];

  return (
    <View className="flex-1">
      <Screen
        header={
          <TitleAppBar
            title="Reports"
            action={
              <IconButton
                icon="download"
                accessibilityLabel={`Export ${(profile?.export_format ?? 'csv').toUpperCase()} report`}
                onPress={exportReport}
              />
            }
          />
        } refreshing={ledger.isRefetching} onRefresh={ledger.refetch}>
        <View accessibilityLabel="Timeframe filter">
          <ChipRow>
            {chips.map((chip) => (
              <Chip key={chip.key} label={chip.label} selected={timeframe === chip.key} onPress={() => setTimeframe(chip.key)} />
            ))}
          </ChipRow>
        </View>

        <View accessibilityLabel="Key metrics" className="gap-md">
          <View className="flex-row gap-md">
            <StatTile
              label="Total Spent"
              delta={`${formatPercent(report.deltas.spent, { signed: true, digits: 0 })} ${report.vs}`}
              value={report.spent}
              format={(v) => formatMoney(v, currency)}
              caption={timeframe === 'month' ? 'this month' : timeframeLabels[timeframe].toLowerCase()}
              footnote={`of ${formatMoney(report.budget, currency)} budget`}
              values={report.spark.spent}
              color={colors.primary}
            />
            <StatTile
              label="Remaining"
              delta={`${formatPercent(report.deltas.remaining, { signed: true, digits: 0 })} ${report.vs}`}
              value={report.remaining}
              format={(v) => formatMoney(v, currency)}
              caption="budget left"
              footnote={`until ${formatShortDate(report.current.end).toLowerCase()}`}
              values={report.spark.remaining}
              color={colors.secondary}
              highlight={report.remaining >= 0}
            />
          </View>
          <View className="flex-row gap-md">
            <StatTile
              label="Daily Average"
              delta={`${formatPercent(report.deltas.daily, { signed: true, digits: 0 })} ${report.vs}`}
              value={report.dailyAverage}
              format={(v) => formatMoney(v, currency)}
              caption={`past ${report.days} days`}
              footnote={`target ${formatMoney((profile?.monthly_budget ?? 0) / 30, currency)}`}
              values={report.spark.daily}
              color={colors.tertiary}
            />
            <StatTile
              label="Savings Rate"
              delta={`${formatPercent(report.deltas.savings, { signed: true, digits: 0 })} ${report.vs}`}
              value={report.savingsRate}
              format={(v) => formatPercent(v)}
              caption="net savings"
              footnote="goal 50.0%"
              values={report.spark.spent.map((v) => -v)}
              color={colors.primary}
            />
          </View>
        </View>

        <Card className="gap-md p-lg">
          <View className="flex-row items-center justify-between">
            <View>
              <Text variant="title-lg">{timeframe === 'month' ? 'Monthly Spending Trend' : 'Spending Trend'}</Text>
              <Text variant="body-sm" className="text-ink-2">
                {periodLabel}
              </Text>
            </View>
            <Text variant="label-md" numeric>
              {formatMoney(report.spent, currency)}
            </Text>
          </View>
          {report.series.length === 0 ? (
            <EmptyState icon="show_chart" title="No spending yet" body="Add expenses to see trends by category." />
          ) : (
            <>
              <View className="pt-sm">
                <LineChart series={report.series} xLabels={report.xLabels} />
              </View>
              <View className="flex-row flex-wrap items-center gap-lg border-t border-line pt-sm">
                {report.series.map((s, index) => (
                  <View key={s.label} className="flex-row items-center gap-xs">
                    <Dot tone={tones[index]!} />
                    <Text variant="label-sm">{s.label}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </Card>

        <Card className="gap-md p-lg">
          <View className="flex-row items-center justify-between">
            <View>
              <Text variant="title-lg">Category Expenditure</Text>
              <Text variant="body-sm" className="text-ink-2">
                {periodLabel}
              </Text>
            </View>
            <Text variant="label-md" numeric className="text-ink-2">
              {report.categoryCount > report.breakdown.length
                ? `Top ${report.breakdown.length} of ${report.categoryCount}`
                : `${report.categoryCount} ${report.categoryCount === 1 ? 'category' : 'categories'}`}
            </Text>
          </View>
          {report.breakdown.length === 0 ? (
            <Text variant="body-sm" className="text-ink-2">
              No expenses in this period.
            </Text>
          ) : (
            <>
              <View className="gap-md pt-xs">
                {report.breakdown.map((entry, index) => (
                  <View key={entry.category?.id ?? 'none'} className="gap-xs">
                    <View className="flex-row items-center justify-between">
                      <Text variant="body-sm">{entry.category?.name ?? 'Uncategorized'}</Text>
                      <Text variant="label-md" numeric>
                        {formatMoney(entry.total, currency)} ({Math.round(entry.share * 100)}%)
                      </Text>
                    </View>
                    <ProgressBar value={entry.share} tone={tones[index]} height={12} />
                  </View>
                ))}
              </View>
              <View className="flex-row flex-wrap items-center gap-lg border-t border-line pt-sm">
                {report.breakdown.map((entry, index) => (
                  <View key={entry.category?.id ?? 'none'} className="flex-row items-center gap-xs">
                    <Dot tone={tones[index]!} />
                    <Text variant="label-sm">{entry.category?.name ?? 'Uncategorized'}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </Card>
      </Screen>
    </View>
  );
}

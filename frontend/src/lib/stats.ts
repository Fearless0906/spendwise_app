import type { Category, Transaction } from './schemas';

export type DateRange = { start: Date; end: Date };

const DAY_MS = 86_400_000;

export function monthRange(date = new Date(), offset = 0): DateRange {
  const start = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  const end = new Date(date.getFullYear(), date.getMonth() + offset + 1, 1);
  return { start, end };
}

export type Timeframe = 'month' | '30d' | 'quarter' | 'ytd';

export const timeframeLabels: Record<Timeframe, string> = {
  month: 'This Month',
  '30d': 'Last 30 Days',
  quarter: 'This Quarter',
  ytd: 'Year to Date',
};

/** Current window plus the equally-sized window right before it, for "vs previous" deltas. */
export function timeframeRanges(timeframe: Timeframe, now = new Date()): { current: DateRange; previous: DateRange } {
  switch (timeframe) {
    case 'month':
      return { current: monthRange(now), previous: monthRange(now, -1) };
    case '30d': {
      const end = new Date(now.getTime() + 1);
      const start = new Date(end.getTime() - 30 * DAY_MS);
      return { current: { start, end }, previous: { start: new Date(start.getTime() - 30 * DAY_MS), end: start } };
    }
    case 'quarter': {
      const q = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), q * 3, 1);
      const end = new Date(now.getFullYear(), q * 3 + 3, 1);
      return { current: { start, end }, previous: { start: new Date(now.getFullYear(), q * 3 - 3, 1), end: start } };
    }
    case 'ytd': {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getTime() + 1);
      const previousStart = new Date(now.getFullYear() - 1, 0, 1);
      const previousEnd = new Date(previousStart.getTime() + (end.getTime() - start.getTime()));
      return { current: { start, end }, previous: { start: previousStart, end: previousEnd } };
    }
  }
}

export function quarterLabel(now = new Date()) {
  return `Q${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
}

export const inRange = (iso: string, range: DateRange) => {
  const time = new Date(iso).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
};

export function filterRange(transactions: Transaction[], range: DateRange) {
  return transactions.filter((tx) => inRange(tx.occurred_at, range));
}

export function total(transactions: Transaction[], kind: Transaction['kind']) {
  return transactions.reduce((sum, tx) => (tx.kind === kind ? sum + tx.amount : sum), 0);
}

/** Percentage change; 0 when there's nothing to compare against. */
export function percentChange(current: number, previous: number) {
  if (previous === 0) return 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export type CategoryTotal = { category: Category | null; total: number; share: number };

export function spendingByCategory(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    const key = tx.category_id ?? 'uncategorized';
    totals.set(key, (totals.get(key) ?? 0) + tx.amount);
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([id, value]) => ({ category: byId.get(id) ?? null, total: value, share: sum ? value / sum : 0 }))
    .sort((a, b) => b.total - a.total);
}

/** Splits a range into `buckets` equal slices and sums expenses in each (for sparklines/trends). */
export function bucketedSpending(
  transactions: Transaction[],
  range: DateRange,
  buckets: number,
  predicate: (tx: Transaction) => boolean = () => true,
) {
  const span = range.end.getTime() - range.start.getTime();
  const values = new Array<number>(buckets).fill(0);
  for (const tx of transactions) {
    if (tx.kind !== 'expense' || !predicate(tx)) continue;
    const offset = new Date(tx.occurred_at).getTime() - range.start.getTime();
    if (offset < 0 || offset >= span) continue;
    values[Math.min(buckets - 1, Math.floor((offset / span) * buckets))]! += tx.amount;
  }
  return values;
}

/** Running balance at the end of each bucket, used for the balance trend line. */
export function balanceTrend(transactions: Transaction[], currentBalance: number, range: DateRange, buckets: number) {
  const span = range.end.getTime() - range.start.getTime();
  const points: number[] = [];
  for (let i = buckets; i >= 1; i--) {
    const cutoff = range.start.getTime() + (span * i) / buckets;
    const after = transactions
      .filter((tx) => new Date(tx.occurred_at).getTime() >= cutoff)
      .reduce((sum, tx) => sum + (tx.kind === 'income' ? tx.amount : -tx.amount), 0);
    points.unshift(currentBalance - after);
  }
  return points;
}

export function daysInRange(range: DateRange, now = new Date()) {
  const end = Math.min(range.end.getTime(), now.getTime());
  return Math.max(1, Math.ceil((end - range.start.getTime()) / DAY_MS));
}

export function daysLeftInMonth(now = new Date()) {
  const { end } = monthRange(now);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));
}

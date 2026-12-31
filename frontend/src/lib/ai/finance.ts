/**
 * Trusted spending figures. The model never computes these; it only explains them.
 * Callers must pass rows that already belong to the signed-in user (RLS or an
 * explicit ownership check). Amounts are treated as numbers with two decimals.
 */

export type FinanceTx = {
  id: string;
  user_id?: string;
  category_id: string | null;
  kind: 'expense' | 'income';
  amount: number;
  merchant: string;
  occurred_at: string;
  status?: string;
};

export type FinanceCategory = {
  id: string;
  name: string;
  is_income: boolean;
};

export type FinanceProfile = {
  id: string;
  currency: string;
  monthly_budget: number;
  budget_alert: boolean;
};

export type PeriodKind = 'daily' | 'weekly' | 'monthly';

export type DateRange = { start: Date; end: Date };

export type CategorySpend = {
  categoryId: string | null;
  name: string;
  total: number;
  share: number;
};

export type BudgetStatus = {
  monthlyBudget: number;
  monthSpent: number;
  remaining: number;
  usedRatio: number;
  usedPercent: number;
  warning80: boolean;
  exceeded100: boolean;
  alertsEnabled: boolean;
};

export type UnusualSpend = {
  transactionId: string;
  merchant: string;
  amount: number;
  categoryName: string;
  typicalAmount: number;
  reason: string;
};

export type PeriodReport = {
  period: PeriodKind;
  start: string;
  end: string;
  spent: number;
  income: number;
  net: number;
  budgetForPeriod: number;
  remaining: number;
  dailyAverage: number;
  categories: CategorySpend[];
  topMerchants: { merchant: string; total: number }[];
  transactionCount: number;
};

export type FinanceSnapshot = {
  source: 'edge' | 'ledger';
  currency: string;
  generatedAt: string;
  budget: BudgetStatus;
  daily: PeriodReport;
  weekly: PeriodReport;
  monthly: PeriodReport;
  unusual: UnusualSpend[];
  monthlyBreakdown: { label: string; values: number[] }[];
  monthLabels: string[];
};

const DAY_MS = 86_400_000;
const UNUSUAL_MIN_SAMPLES = 6;
const UNUSUAL_LOOKBACK_DAYS = 90;
const UNUSUAL_RECENT_DAYS = 7;

export function money(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function inRange(iso: string, range: DateRange) {
  const time = new Date(iso).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
}

export function periodRange(kind: PeriodKind, now = new Date()): DateRange {
  if (kind === 'daily') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { start, end: new Date(start.getTime() + DAY_MS) };
  }
  if (kind === 'weekly') {
    const mondayOffset = (now.getDay() + 6) % 7;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
    return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
  }
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start, end: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
}

export function daysInMonth(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export function assertOwnedRows(userId: string, rows: { user_id?: string }[]) {
  for (const row of rows) {
    if (row.user_id && row.user_id !== userId) {
      throw new Error('Refusing to use another account’s data');
    }
  }
}

function expenses(transactions: FinanceTx[], range: DateRange) {
  return transactions.filter((tx) => tx.kind === 'expense' && inRange(tx.occurred_at, range));
}

function sumKind(transactions: FinanceTx[], range: DateRange, kind: FinanceTx['kind']) {
  return money(
    transactions.reduce((sum, tx) => (tx.kind === kind && inRange(tx.occurred_at, range) ? sum + tx.amount : sum), 0),
  );
}

export function spendingByCategory(
  transactions: FinanceTx[],
  categories: FinanceCategory[],
  range: DateRange,
): CategorySpend[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const totals = new Map<string, number>();
  for (const tx of expenses(transactions, range)) {
    const key = tx.category_id ?? 'uncategorized';
    totals.set(key, (totals.get(key) ?? 0) + tx.amount);
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([id, total]) => ({
      categoryId: id === 'uncategorized' ? null : id,
      name: id === 'uncategorized' ? 'Uncategorized' : (names.get(id) ?? 'Uncategorized'),
      total: money(total),
      share: sum ? total / sum : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function topMerchants(transactions: FinanceTx[], range: DateRange, limit = 5) {
  const totals = new Map<string, number>();
  for (const tx of expenses(transactions, range)) {
    totals.set(tx.merchant, (totals.get(tx.merchant) ?? 0) + tx.amount);
  }
  return [...totals.entries()]
    .map(([merchant, total]) => ({ merchant, total: money(total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function budgetStatus(profile: FinanceProfile, transactions: FinanceTx[], now = new Date()): BudgetStatus {
  const month = periodRange('monthly', now);
  const monthSpent = sumKind(transactions, month, 'expense');
  const monthlyBudget = money(profile.monthly_budget);
  const usedRatio = monthlyBudget > 0 ? monthSpent / monthlyBudget : 0;
  return {
    monthlyBudget,
    monthSpent,
    remaining: money(monthlyBudget - monthSpent),
    usedRatio,
    usedPercent: Math.floor(usedRatio * 100),
    warning80: monthlyBudget > 0 && monthSpent >= monthlyBudget * 0.8,
    exceeded100: monthlyBudget > 0 && monthSpent >= monthlyBudget,
    alertsEnabled: profile.budget_alert,
  };
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

function mad(values: number[], centre: number) {
  return median(values.map((value) => Math.abs(value - centre)));
}

function isRecurringAmount(amount: number, peers: number[]) {
  const similar = peers.filter((peer) => Math.abs(peer - amount) / Math.max(amount, 0.01) <= 0.1);
  return similar.length >= 2;
}

/**
 * Flags a recent expense only when the user has enough history in that category,
 * the amount is far above their own typical spend, and it is not a repeating bill.
 */
export function detectUnusualSpending(
  transactions: FinanceTx[],
  categories: FinanceCategory[],
  monthlyBudget: number,
  now = new Date(),
): UnusualSpend[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const lookbackStart = new Date(now.getTime() - UNUSUAL_LOOKBACK_DAYS * DAY_MS);
  const recentStart = new Date(now.getTime() - UNUSUAL_RECENT_DAYS * DAY_MS);
  const history = transactions.filter(
    (tx) => tx.kind === 'expense' && new Date(tx.occurred_at).getTime() >= lookbackStart.getTime(),
  );
  const flagged: UnusualSpend[] = [];

  for (const tx of history) {
    const occurred = new Date(tx.occurred_at).getTime();
    if (occurred < recentStart.getTime() || occurred > now.getTime()) continue;
    const peers = history.filter(
      (other) => other.id !== tx.id && other.category_id === tx.category_id && other.occurred_at < tx.occurred_at,
    );
    if (peers.length < UNUSUAL_MIN_SAMPLES) continue;
    const amounts = peers.map((peer) => peer.amount);
    const typical = median(amounts);
    const spread = Math.max(mad(amounts, typical), typical * 0.25);
    const floor = Math.max(25, monthlyBudget > 0 ? monthlyBudget * 0.05 : 25);
    const threshold = Math.max(typical * 3, typical + 3 * spread, floor);
    if (tx.amount < threshold) continue;
    if (isRecurringAmount(tx.amount, amounts)) continue;
    flagged.push({
      transactionId: tx.id,
      merchant: tx.merchant,
      amount: money(tx.amount),
      categoryName: tx.category_id ? (names.get(tx.category_id) ?? 'Uncategorized') : 'Uncategorized',
      typicalAmount: money(typical),
      reason: `${tx.merchant} is ${money(tx.amount)} versus a typical ${money(typical)} in this category.`,
    });
  }

  return flagged.sort((a, b) => b.amount - a.amount).slice(0, 5);
}

function budgetForPeriod(kind: PeriodKind, monthlyBudget: number, now: Date) {
  const days = daysInMonth(now);
  if (kind === 'monthly') return money(monthlyBudget);
  if (kind === 'weekly') return money((monthlyBudget / days) * 7);
  return money(monthlyBudget / days);
}

export function buildPeriodReport(
  kind: PeriodKind,
  transactions: FinanceTx[],
  categories: FinanceCategory[],
  monthlyBudget: number,
  now = new Date(),
): PeriodReport {
  const range = periodRange(kind, now);
  const spent = sumKind(transactions, range, 'expense');
  const income = sumKind(transactions, range, 'income');
  const elapsedDays = Math.max(
    1,
    Math.ceil((Math.min(range.end.getTime(), now.getTime() + 1) - range.start.getTime()) / DAY_MS),
  );
  const budget = budgetForPeriod(kind, monthlyBudget, now);
  return {
    period: kind,
    start: range.start.toISOString(),
    end: range.end.toISOString(),
    spent,
    income,
    net: money(income - spent),
    budgetForPeriod: budget,
    remaining: money(budget - spent),
    dailyAverage: money(spent / elapsedDays),
    categories: spendingByCategory(transactions, categories, range),
    topMerchants: topMerchants(transactions, range),
    transactionCount: transactions.filter((tx) => inRange(tx.occurred_at, range)).length,
  };
}

function weeklyBuckets(transactions: FinanceTx[], now: Date) {
  const month = periodRange('monthly', now);
  const buckets = 4;
  const span = month.end.getTime() - month.start.getTime();
  const values = new Array<number>(buckets).fill(0);
  for (const tx of expenses(transactions, month)) {
    const offset = new Date(tx.occurred_at).getTime() - month.start.getTime();
    values[Math.min(buckets - 1, Math.floor((offset / span) * buckets))]! += tx.amount;
  }
  return values.map(money);
}

export function buildFinanceSnapshot(input: {
  userId: string;
  profile: FinanceProfile;
  categories: FinanceCategory[];
  transactions: FinanceTx[];
  source: FinanceSnapshot['source'];
  now?: Date;
}): FinanceSnapshot {
  const now = input.now ?? new Date();
  if (input.profile.id !== input.userId) {
    throw new Error('Profile does not belong to the signed-in user');
  }
  assertOwnedRows(input.userId, input.transactions);

  const monthly = buildPeriodReport('monthly', input.transactions, input.categories, input.profile.monthly_budget, now);
  const top = monthly.categories.slice(0, 3);
  return {
    source: input.source,
    currency: input.profile.currency,
    generatedAt: now.toISOString(),
    budget: budgetStatus(input.profile, input.transactions, now),
    daily: buildPeriodReport('daily', input.transactions, input.categories, input.profile.monthly_budget, now),
    weekly: buildPeriodReport('weekly', input.transactions, input.categories, input.profile.monthly_budget, now),
    monthly,
    unusual: detectUnusualSpending(input.transactions, input.categories, input.profile.monthly_budget, now),
    monthlyBreakdown: top.map((entry) => ({
      label: entry.name,
      values: weeklyBuckets(
        input.transactions.filter((tx) => tx.category_id === entry.categoryId),
        now,
      ),
    })),
    monthLabels: ['W1', 'W2', 'W3', 'W4'],
  };
}

export type MonthComparison = {
  previousIncome: number;
  previousExpenses: number;
  incomeChangePercent: number;
  expenseChangePercent: number;
};

export type MonthlyAiReport = {
  currency: string;
  monthStart: string;
  income: number;
  expenses: number;
  remainingBalance: number;
  budgetRemaining: number;
  spendingByCategory: CategorySpend[];
  highestCategory: CategorySpend | null;
  comparison: MonthComparison;
  observations: string[];
  budgetSuggestions: string[];
};

function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return money(((current - previous) / Math.abs(previous)) * 100);
}

/** Monthly report fields computed only from the signed-in user's rows. */
export function buildMonthlyAiReport(input: {
  userId: string;
  profile: FinanceProfile;
  categories: FinanceCategory[];
  transactions: FinanceTx[];
  now?: Date;
}): MonthlyAiReport {
  const now = input.now ?? new Date();
  if (input.profile.id !== input.userId) throw new Error('Profile does not belong to the signed-in user');
  assertOwnedRows(input.userId, input.transactions);

  const current = buildPeriodReport('monthly', input.transactions, input.categories, input.profile.monthly_budget, now);
  const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previous = buildPeriodReport(
    'monthly',
    input.transactions,
    input.categories,
    input.profile.monthly_budget,
    previousStart,
  );
  const highest = current.categories[0] ?? null;
  const budget = budgetStatus(input.profile, input.transactions, now);
  const observations: string[] = [];
  const budgetSuggestions: string[] = [];

  if (current.spent === 0 && current.income === 0) {
    observations.push('No income or expenses are recorded for this month yet.');
  } else {
    observations.push(
      `This month income is ${current.income.toFixed(2)} and expenses are ${current.spent.toFixed(2)}.`,
    );
  }
  if (highest) {
    observations.push(`${highest.name} is the highest spending category at ${Math.round(highest.share * 100)}%.`);
  }
  if (previous.spent > 0 || previous.income > 0) {
    observations.push(
      `Expenses changed ${percentChange(current.spent, previous.spent)}% versus last month.`,
    );
  }
  if (budget.exceeded100) {
    observations.push('Spending has reached or passed the monthly budget.');
    budgetSuggestions.push('Expenses are over the monthly budget. Lower flexible categories or raise the budget in Settings.');
  } else if (budget.warning80) {
    observations.push('Spending has reached 80% of the monthly budget.');
    budgetSuggestions.push(`${budget.remaining.toFixed(2)} remains in the monthly budget. Slow discretionary spending.`);
  } else if (budget.monthlyBudget > 0) {
    budgetSuggestions.push(`${budget.remaining.toFixed(2)} remains in the monthly budget.`);
  }
  if (highest && highest.share >= 0.4) {
    budgetSuggestions.push(`Watch ${highest.name}; it is ${Math.round(highest.share * 100)}% of this month’s expenses.`);
  }

  return {
    currency: input.profile.currency,
    monthStart: current.start,
    income: current.income,
    expenses: current.spent,
    remainingBalance: current.net,
    budgetRemaining: budget.remaining,
    spendingByCategory: current.categories,
    highestCategory: highest,
    comparison: {
      previousIncome: previous.income,
      previousExpenses: previous.spent,
      incomeChangePercent: percentChange(current.income, previous.income),
      expenseChangePercent: percentChange(current.spent, previous.spent),
    },
    observations,
    budgetSuggestions,
  };
}

export type ExpenseAnalysis = {
  expenses: number;
  spendingByCategory: CategorySpend[];
  unusual: UnusualSpend[];
  budget: BudgetStatus;
  observations: string[];
};

export function analyzeExpenses(input: {
  userId: string;
  profile: FinanceProfile;
  categories: FinanceCategory[];
  transactions: FinanceTx[];
  now?: Date;
}): ExpenseAnalysis {
  const report = buildMonthlyAiReport(input);
  const snapshotBudget = budgetStatus(input.profile, input.transactions, input.now ?? new Date());
  return {
    expenses: report.expenses,
    spendingByCategory: report.spendingByCategory,
    unusual: detectUnusualSpending(input.transactions, input.categories, input.profile.monthly_budget, input.now ?? new Date()),
    budget: snapshotBudget,
    observations: report.observations,
  };
}

/** Figures the model may see. No user id, email, notes, receipts, or wallet numbers. */
export function snapshotForModel(snapshot: FinanceSnapshot) {
  const pack = (report: PeriodReport) => ({
    period: report.period,
    spent: report.spent,
    income: report.income,
    remaining: report.remaining,
    budgetForPeriod: report.budgetForPeriod,
    dailyAverage: report.dailyAverage,
    categories: report.categories.slice(0, 6).map((entry) => ({
      name: entry.name,
      total: entry.total,
      sharePercent: Math.round(entry.share * 100),
    })),
    topMerchants: report.topMerchants,
  });
  return {
    currency: snapshot.currency,
    budget: {
      monthlyBudget: snapshot.budget.monthlyBudget,
      monthSpent: snapshot.budget.monthSpent,
      remaining: snapshot.budget.remaining,
      usedPercent: snapshot.budget.usedPercent,
      warning80: snapshot.budget.warning80,
      exceeded100: snapshot.budget.exceeded100,
    },
    daily: pack(snapshot.daily),
    weekly: pack(snapshot.weekly),
    monthly: pack(snapshot.monthly),
    unusual: snapshot.unusual.map((item) => ({
      merchant: item.merchant,
      amount: item.amount,
      category: item.categoryName,
      typicalAmount: item.typicalAmount,
    })),
  };
}

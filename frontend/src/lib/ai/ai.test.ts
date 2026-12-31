import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { suggestCategory } from './categorize.ts';
import { askSpendWise } from './chat.ts';
import { defaultAiSettings } from './config.ts';
import {
  analyzeExpenses,
  assertOwnedRows,
  budgetStatus,
  buildFinanceSnapshot,
  buildMonthlyAiReport,
  buildPeriodReport,
  detectUnusualSpending,
  snapshotForModel,
  type FinanceCategory,
  type FinanceProfile,
  type FinanceTx,
} from './finance.ts';
import { isDuplicateRequest, logAi } from './log.ts';
import { fetchWithTimeout } from './http.ts';
import { detectLanguage } from './language.ts';
import { parseCategorySuggestion, parseChatReply, readCompletionText } from './parse.ts';
import { createLocalLlamaProvider } from './provider.ts';

const userId = '00000000-0000-4000-8000-00000000a1e5';
const otherId = '00000000-0000-4000-8000-00000000b2f6';
const now = new Date('2026-12-31T12:00:00');

const profile: FinanceProfile = {
  id: userId,
  currency: 'USD',
  monthly_budget: 3000,
  budget_alert: true,
};

const categories: FinanceCategory[] = [
  { id: 'c-food', name: 'Food & Groceries', is_income: false },
  { id: 'c-dining', name: 'Dining Out', is_income: false },
  { id: 'c-income', name: 'Income', is_income: true },
];

function tx(partial: Partial<FinanceTx> & Pick<FinanceTx, 'id' | 'amount' | 'merchant' | 'occurred_at'>): FinanceTx {
  return {
    user_id: userId,
    category_id: 'c-food',
    kind: 'expense',
    ...partial,
  };
}

const monthTx: FinanceTx[] = [
  tx({ id: '1', amount: 85.5, merchant: "Trader Joe's", occurred_at: '2026-12-31T08:00:00' }),
  tx({ id: '2', amount: 142.5, merchant: 'Whole Foods Market', occurred_at: '2026-12-30T08:00:00' }),
  tx({
    id: '3',
    amount: 18.75,
    merchant: 'Chipotle Mexican Grill',
    category_id: 'c-dining',
    occurred_at: '2026-12-26T08:00:00',
  }),
  tx({
    id: '4',
    amount: 3250,
    merchant: 'Salary Deposit',
    category_id: 'c-income',
    kind: 'income',
    occurred_at: '2026-12-29T08:00:00',
  }),
];

describe('auth and ownership', () => {
  it('rejects rows that belong to another user', () => {
    assert.throws(() => assertOwnedRows(userId, [{ user_id: otherId }]), /another account/);
  });

  it('refuses a snapshot when the profile is not the signed-in user', () => {
    assert.throws(
      () =>
        buildFinanceSnapshot({
          userId,
          profile: { ...profile, id: otherId },
          categories,
          transactions: monthTx,
          source: 'ledger',
          now,
        }),
      /signed-in user/,
    );
  });
});

describe('spending calculations and reports', () => {
  it('totals monthly expenses and income from trusted rows', () => {
    const report = buildPeriodReport('monthly', monthTx, categories, 3000, now);
    assert.equal(report.spent, 246.75);
    assert.equal(report.income, 3250);
    assert.equal(report.categories[0]?.name, 'Food & Groceries');
  });

  it('builds daily and weekly reports from the same rows', () => {
    const daily = buildPeriodReport('daily', monthTx, categories, 3000, now);
    const weekly = buildPeriodReport('weekly', monthTx, categories, 3000, now);
    assert.equal(daily.spent, 85.5);
    assert.ok(weekly.spent >= daily.spent);
    assert.equal(weekly.period, 'weekly');
  });

  it('reuses the existing 80% and 100% budget thresholds', () => {
    const warning = budgetStatus(profile, [tx({ id: 'w', amount: 2400, merchant: 'Rent', occurred_at: '2026-12-10T00:00:00' })], now);
    const exceeded = budgetStatus(profile, [tx({ id: 'e', amount: 3000, merchant: 'Rent', occurred_at: '2026-12-10T00:00:00' })], now);
    assert.equal(warning.warning80, true);
    assert.equal(warning.exceeded100, false);
    assert.equal(exceeded.exceeded100, true);
  });
});

describe('unusual spending', () => {
  it('does not flag ordinary spend or short history', () => {
    const history = Array.from({ length: 4 }, (_, index) =>
      tx({
        id: `h${index}`,
        amount: 40,
        merchant: 'Market',
        occurred_at: `2026-12-${String(10 + index).padStart(2, '0')}T00:00:00`,
      }),
    );
    assert.equal(detectUnusualSpending(history, categories, 3000, now).length, 0);
  });

  it('flags a large outlier after enough typical purchases', () => {
    const history = Array.from({ length: 8 }, (_, index) =>
      tx({
        id: `p${index}`,
        amount: 40,
        merchant: 'Market',
        occurred_at: `2026-11-${String(10 + index).padStart(2, '0')}T00:00:00`,
      }),
    );
    history.push(tx({ id: 'odd', amount: 420, merchant: 'Luxury Market', occurred_at: '2026-12-30T00:00:00' }));
    const flagged = detectUnusualSpending(history, categories, 3000, now);
    assert.equal(flagged.length, 1);
    assert.equal(flagged[0]?.merchant, 'Luxury Market');
  });

  it('does not flag a repeating bill of the same amount', () => {
    const history = Array.from({ length: 8 }, (_, index) =>
      tx({
        id: `r${index}`,
        amount: 120,
        merchant: 'Electric Utility',
        occurred_at: `2026-11-${String(10 + index).padStart(2, '0')}T00:00:00`,
      }),
    );
    history.push(tx({ id: 'bill', amount: 120, merchant: 'Electric Utility', occurred_at: '2026-12-30T00:00:00' }));
    assert.equal(detectUnusualSpending(history, categories, 3000, now).length, 0);
  });
});

describe('response parsing', () => {
  it('reads OpenAI-compatible completion JSON', () => {
    const text = readCompletionText({
      choices: [{ message: { content: '{"merchant":"Shell","category":"Transport","confidence":0.8,"reason":"Fuel"}' } }],
    });
    assert.match(text, /Shell/);
  });

  it('parses a fenced category suggestion limited to the user categories', () => {
    const suggestion = parseCategorySuggestion(
      '```json\n{"merchant":"Shell","category":"Transport","confidence":0.9,"reason":"Gas station"}\n```',
      ['Transport', 'Dining Out'],
    );
    assert.equal(suggestion.category, 'Transport');
  });

  it('rejects a category the user does not have', () => {
    assert.throws(
      () =>
        parseCategorySuggestion('{"merchant":"Shell","category":"Crypto","confidence":0.9,"reason":"Nope"}', [
          'Transport',
        ]),
      /not in your list/,
    );
  });

  it('rejects invalid JSON', () => {
    assert.throws(() => parseCategorySuggestion('not json', ['Transport']), /JSON/);
  });

  it('falls back to plain chat text when the model skips JSON', () => {
    assert.equal(parseChatReply('You spent within budget.').reply, 'You spent within budget.');
  });
});

describe('connectivity, timeouts and offline AI', () => {
  it('reports a successful models probe', async () => {
    const provider = createLocalLlamaProvider({
      fetchImpl: async (url) => {
        assert.match(String(url), /\/v1\/models$/);
        return new Response(JSON.stringify({ data: [{ id: 'Qwen2.5-1.5B-Instruct-Q4_K_M' }] }), { status: 200 });
      },
    });
    const status = await provider.testConnection(defaultAiSettings());
    assert.equal(status.ok, true);
  });

  it('times out a hung request', async () => {
    await assert.rejects(
      () =>
        fetchWithTimeout(
          'http://127.0.0.1:8080/v1/models',
          {},
          20,
          (_url, init) =>
            new Promise((_, reject) => {
              init?.signal?.addEventListener('abort', () => {
                const error = new Error('aborted');
                error.name = 'AbortError';
                reject(error);
              });
            }),
        ),
      /too long/,
    );
  });

  it('uses trusted figures when the model is offline', async () => {
    const snapshot = buildFinanceSnapshot({
      userId,
      profile,
      categories,
      transactions: monthTx,
      source: 'ledger',
      now,
    });
    const turn = await askSpendWise({
      question: 'How much did I spend this month?',
      settings: defaultAiSettings(),
      snapshot,
      history: [],
      provider: {
        id: 'local',
        testConnection: async () => ({
          ok: false,
          provider: 'local',
          baseUrl: '',
          model: '',
          detail: 'offline',
          checkedAt: now.toISOString(),
        }),
        complete: async () => {
          throw new Error('offline');
        },
      },
    });
    assert.equal(turn.offline, true);
    assert.match(turn.reply, /246\.75/);
  });

  it('does not send extra personal fields to the model', () => {
    const snapshot = buildFinanceSnapshot({
      userId,
      profile,
      categories,
      transactions: monthTx,
      source: 'edge',
      now,
    });
    const packed = JSON.stringify(snapshotForModel(snapshot));
    assert.equal(packed.includes(userId), false);
    assert.equal(packed.includes('receipt'), false);
  });
});

describe('categorization', () => {
  it('returns merchant, category, confidence and reason from the model', async () => {
    const result = await suggestCategory({
      merchant: 'Shell Gas Station',
      amount: 45,
      categories: [...categories, { id: 'c-transport', name: 'Transport', is_income: false }],
      settings: defaultAiSettings(),
      provider: {
        id: 'local',
        testConnection: async () => ({
          ok: true,
          provider: 'local',
          baseUrl: '',
          model: '',
          detail: '',
          checkedAt: now.toISOString(),
        }),
        complete: async () =>
          JSON.stringify({
            merchant: 'Shell Gas Station',
            category: 'Transport',
            confidence: 0.86,
            reason: 'Fuel purchase',
          }),
      },
    });
    assert.equal(result.source, 'model');
    assert.equal(result.suggestion.category, 'Transport');
    assert.equal(result.suggestion.merchant, 'Shell Gas Station');
  });

  it('falls back to a heuristic when the model returns an unknown category', async () => {
    const result = await suggestCategory({
      merchant: 'Whole Foods Market',
      categories,
      settings: defaultAiSettings(),
      provider: {
        id: 'local',
        testConnection: async () => ({
          ok: true,
          provider: 'local',
          baseUrl: '',
          model: '',
          detail: '',
          checkedAt: now.toISOString(),
        }),
        complete: async () =>
          JSON.stringify({
            merchant: 'Whole Foods Market',
            category: 'Crypto',
            confidence: 0.9,
            reason: 'Invented',
          }),
      },
    });
    assert.equal(result.source, 'heuristic');
    assert.equal(result.suggestion.category, 'Food & Groceries');
  });
});

describe('language and mutation safety', () => {
  it('detects Filipino and Cebuano questions', () => {
    assert.equal(detectLanguage('Magkano ang gastos ko ngayong buwan?'), 'fil');
    assert.equal(detectLanguage('Pila akong nagasto karon? Unsa akong gasto?'), 'ceb');
  });

  it('builds a monthly report with previous-month comparison and no foreign rows', () => {
    const report = buildMonthlyAiReport({
      userId,
      profile,
      categories,
      transactions: [
        ...monthTx,
        tx({ id: 'prev', amount: 50, merchant: 'Old Market', occurred_at: '2026-11-12T08:00:00' }),
      ],
      now,
    });
    assert.equal(report.income, 3250);
    assert.equal(report.expenses, 246.75);
    assert.equal(report.remainingBalance, 3003.25);
    assert.equal(report.highestCategory?.name, 'Food & Groceries');
    assert.equal(report.comparison.previousExpenses, 50);
    assert.ok(report.observations.length > 0);
    assert.ok(report.budgetSuggestions.length > 0);
    assert.throws(
      () =>
        buildMonthlyAiReport({
          userId,
          profile,
          categories,
          transactions: [tx({ id: 'x', amount: 9, merchant: 'Nope', occurred_at: '2026-12-02T00:00:00', user_id: otherId })],
          now,
        }),
      /another account/,
    );
  });

  it('analyzes expenses from the signed-in user only', () => {
    const analysis = analyzeExpenses({ userId, profile, categories, transactions: monthTx, now });
    assert.equal(analysis.expenses, 246.75);
    assert.equal(analysis.budget.monthlyBudget, 3000);
  });

  it('ignores a duplicate chat send while a request is in flight', () => {
    assert.equal(
      isDuplicateRequest({ pending: true, text: 'hello', lastText: 'hello', lastAt: 1, now: 2 }),
      true,
    );
    assert.equal(
      isDuplicateRequest({ pending: false, text: 'hello', lastText: 'other', lastAt: 1, now: 5000 }),
      false,
    );
  });

  it('logs AI events without financial details', () => {
    const lines: string[] = [];
    const original = console.info;
    console.info = (message?: unknown) => {
      lines.push(String(message));
    };
    try {
      logAi('chat', { status: 'ok', durationMs: 12, offline: false });
    } finally {
      console.info = original;
    }
    assert.equal(lines[0]?.includes('246'), false);
    assert.match(lines[0] ?? '', /spendwise-ai chat/);
  });

  it('accepts categorization JSON that uses explanation instead of reason', () => {
    const suggestion = parseCategorySuggestion(
      '{"category":"Transport","confidence":0.7,"explanation":"Fuel stop"}',
      ['Transport'],
    );
    assert.equal(suggestion.category, 'Transport');
    assert.equal(suggestion.reason, 'Fuel stop');
  });

  it('refuses delete or transfer requests without calling the model', async () => {
    const snapshot = buildFinanceSnapshot({
      userId,
      profile,
      categories,
      transactions: monthTx,
      source: 'ledger',
      now,
    });
    let called = false;
    const turn = await askSpendWise({
      question: 'Please delete my last transaction',
      settings: defaultAiSettings(),
      snapshot,
      history: [],
      provider: {
        id: 'local',
        testConnection: async () => ({
          ok: true,
          provider: 'local',
          baseUrl: '',
          model: '',
          detail: '',
          checkedAt: now.toISOString(),
        }),
        complete: async () => {
          called = true;
          return 'deleted';
        },
      },
    });
    assert.equal(called, false);
    assert.match(turn.reply, /cannot edit, delete, or move money/);
  });
});

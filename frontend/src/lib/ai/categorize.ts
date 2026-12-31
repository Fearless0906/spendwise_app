import { AI_CATEGORIZE_TIMEOUT_MS } from './config';
import type { AiSettings } from './config';
import { parseCategorySuggestion, type CategorySuggestion } from './parse';
import { categorizeMessages } from './prompts';
import { getAiProvider, type AiProvider } from './provider';

const KEYWORDS: { pattern: RegExp; names: string[] }[] = [
  { pattern: /whole foods|trader joe|costco|grocery|market|supermarket|puregold|sm hyper/i, names: ['Food & Groceries'] },
  { pattern: /coffee|chipotle|restaurant|grill|dining|jollibee|mcdonald|starbucks|cafe/i, names: ['Dining Out'] },
  { pattern: /shell|gas|metro|uber|grab|fuel|transport|parking/i, names: ['Transport'] },
  { pattern: /netflix|spotify|cinema|movie|game|entertainment/i, names: ['Entertainment'] },
  { pattern: /electric|utility|apartment|rent|housing|water|internet/i, names: ['Housing & Utilities'] },
  { pattern: /phone|bill|fee|insurance|subscription/i, names: ['Bills & Fees'] },
  { pattern: /salary|payroll|freelance|deposit|income/i, names: ['Income'] },
];

export function heuristicCategory(
  merchant: string,
  categories: { id: string; name: string; is_income: boolean }[],
): CategorySuggestion | null {
  for (const rule of KEYWORDS) {
    if (!rule.pattern.test(merchant)) continue;
    const match = categories.find((category) => rule.names.includes(category.name));
    if (!match) continue;
    return {
      merchant,
      category: match.name,
      confidence: 0.45,
      reason: `Matched “${merchant}” to your ${match.name} category while the local model was unavailable.`,
    };
  }
  return null;
}

export async function suggestCategory(input: {
  merchant: string;
  amount?: number;
  categories: { id: string; name: string; is_income: boolean }[];
  settings: AiSettings;
  provider?: AiProvider;
}): Promise<{ suggestion: CategorySuggestion; source: 'model' | 'heuristic' }> {
  const allowed = input.categories.map((category) => category.name);
  if (!input.settings.enabled) {
    const fallback = heuristicCategory(input.merchant, input.categories);
    if (!fallback) throw new Error('SpendWise AI is turned off');
    return { suggestion: fallback, source: 'heuristic' };
  }

  try {
    const provider = input.provider ?? getAiProvider(input.settings.provider);
    const text = await provider.complete(
      input.settings,
      categorizeMessages({ merchant: input.merchant, amount: input.amount, categories: input.categories }),
      { timeoutMs: Math.min(input.settings.timeoutMs || AI_CATEGORIZE_TIMEOUT_MS, AI_CATEGORIZE_TIMEOUT_MS), temperature: 0.1, maxTokens: 180 },
    );
    const suggestion = parseCategorySuggestion(text, allowed);
    return { suggestion: { ...suggestion, merchant: suggestion.merchant || input.merchant }, source: 'model' };
  } catch (error) {
    const fallback = heuristicCategory(input.merchant, input.categories);
    if (fallback) return { suggestion: fallback, source: 'heuristic' };
    throw error instanceof Error ? error : new Error('Could not suggest a category');
  }
}

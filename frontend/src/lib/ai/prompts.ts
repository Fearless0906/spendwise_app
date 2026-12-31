import { languageInstruction, type AiLanguage } from './language';
import type { FinanceSnapshot } from './finance';
import { snapshotForModel } from './finance';

export function categorizeMessages(input: {
  merchant: string;
  amount?: number;
  categories: { name: string; is_income: boolean }[];
}) {
  const names = input.categories.map((category) => category.name);
  return [
    {
      role: 'system' as const,
      content:
        'You categorize a single purchase for SpendWise. Reply with JSON only: {"merchant":"...","category":"...","confidence":0.0,"reason":"..."}. ' +
        `category must be exactly one of: ${names.join(', ')}. Do not invent amounts or categories. Do not include extra keys.`,
    },
    {
      role: 'user' as const,
      content: JSON.stringify({
        merchant: input.merchant,
        amount: input.amount ?? null,
        categories: input.categories.map((category) => ({
          name: category.name,
          kind: category.is_income ? 'income' : 'expense',
        })),
      }),
    },
  ];
}

export function chatMessages(input: {
  question: string;
  language: AiLanguage;
  snapshot: FinanceSnapshot;
  history: { role: 'user' | 'assistant'; content: string }[];
}) {
  const figures = snapshotForModel(input.snapshot);
  return [
    {
      role: 'system' as const,
      content:
        'You are SpendWise AI, a personal financial assistant. ' +
        languageInstruction(input.language) +
        ' Use only the figures in the JSON snapshot. Never invent, recompute, or override numbers. ' +
        'Never claim you moved money, edited, or deleted a record. If asked to change data, say the user must confirm in the SpendWise app. ' +
        'Keep replies short. Prefer JSON: {"reply":"...","language":"en"|"fil"|"ceb"}.',
    },
    {
      role: 'user' as const,
      content: `Trusted figures (do not change these numbers):\n${JSON.stringify(figures)}`,
    },
    ...input.history.slice(-6),
    { role: 'user' as const, content: input.question },
  ];
}

const MUTATION_PATTERN =
  /\b(delete|remove|erase|edit|update|change|transfer|send money|move money|pay|withdraw)\b/i;

export function isMutationRequest(question: string) {
  return MUTATION_PATTERN.test(question);
}

export function mutationRefusal(language: AiLanguage) {
  if (language === 'fil') {
    return 'Hindi ako maaaring magbura, mag-edit, o maglipat ng pera. Gawin iyon sa SpendWise at kumpirmahin doon.';
  }
  if (language === 'ceb') {
    return 'Dili ko makapapas, maka-edit, o makabalhin og kwarta. Buhata na sa SpendWise ug kumpirmahi didto.';
  }
  return 'I cannot edit, delete, or move money. Please do that in SpendWise and confirm it there.';
}

import type { AiSettings } from './config';
import { logAi } from './log';
import type { FinanceSnapshot } from './finance';
import { detectLanguage, type AiLanguage } from './language';
import { parseChatReply } from './parse';
import { chatMessages, isMutationRequest, mutationRefusal } from './prompts';
import { getAiProvider, type AiProvider } from './provider';

export type AssistantTurn = {
  reply: string;
  language: AiLanguage;
  offline: boolean;
};

function offlineReply(snapshot: FinanceSnapshot, language: AiLanguage) {
  const spent = snapshot.monthly.spent.toFixed(2);
  const budget = snapshot.budget.monthlyBudget.toFixed(2);
  if (language === 'fil') {
    return `Offline ang local AI. Ayon sa SpendWise, ${snapshot.currency} ${spent} ang nagastos ngayong buwan sa budget na ${snapshot.currency} ${budget}.`;
  }
  if (language === 'ceb') {
    return `Offline ang local AI. Sumala sa SpendWise, ${snapshot.currency} ${spent} ang nagasto karong bulana sa budget nga ${snapshot.currency} ${budget}.`;
  }
  return `The local AI is offline. SpendWise shows ${snapshot.currency} ${spent} spent this month against a ${snapshot.currency} ${budget} budget.`;
}

export async function askSpendWise(input: {
  question: string;
  settings: AiSettings;
  snapshot: FinanceSnapshot;
  history: { role: 'user' | 'assistant'; content: string }[];
  provider?: AiProvider;
}): Promise<AssistantTurn> {
  const language = detectLanguage(input.question, input.settings.language);
  if (isMutationRequest(input.question)) {
    return { reply: mutationRefusal(language), language, offline: false };
  }
  if (!input.settings.enabled) {
    logAi('chat', { status: 'disabled', offline: true });
    return { reply: offlineReply(input.snapshot, language), language, offline: true };
  }
  const started = Date.now();
  try {
    const provider = input.provider ?? getAiProvider(input.settings.provider);
    const text = await provider.complete(
      input.settings,
      chatMessages({
        question: input.question,
        language,
        snapshot: input.snapshot,
        history: input.history,
      }),
      { timeoutMs: input.settings.timeoutMs, temperature: 0.3, maxTokens: 350 },
    );
    const parsed = parseChatReply(text);
    logAi('chat', { status: 'ok', durationMs: Date.now() - started, offline: false });
    return { reply: parsed.reply, language: parsed.language ?? language, offline: false };
  } catch {
    logAi('chat', { status: 'offline', durationMs: Date.now() - started, offline: true });
    return { reply: offlineReply(input.snapshot, language), language, offline: true };
  }
}

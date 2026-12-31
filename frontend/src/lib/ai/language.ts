export type AiLanguage = 'en' | 'fil' | 'ceb';

export const languageLabels: Record<AiLanguage, string> = {
  en: 'English',
  fil: 'Filipino',
  ceb: 'Cebuano',
};

const FILIPINO = [
  'ako',
  'ang',
  'mga',
  'saan',
  'magkano',
  'gastos',
  'buwan',
  'linggo',
  'badyet',
  'pera',
  'kumusta',
  'salamat',
  'ano',
  'paano',
];
const CEBUANO = ['unsa', 'pila', 'nako', 'karon', 'gasto', 'bulan', 'semana', 'kwarta', 'asa', 'kumusta ka', 'salamat kaayo'];

export function detectLanguage(text: string, fallback: AiLanguage = 'en'): AiLanguage {
  const lower = ` ${text.toLowerCase()} `;
  const cebuanoHits = CEBUANO.filter((word) => lower.includes(` ${word} `) || lower.includes(word)).length;
  const filipinoHits = FILIPINO.filter((word) => lower.includes(` ${word} `)).length;
  if (cebuanoHits >= 2 || (cebuanoHits >= 1 && filipinoHits === 0 && /unsa|pila|nako|karon/.test(lower))) {
    return 'ceb';
  }
  if (filipinoHits >= 2) return 'fil';
  return fallback;
}

export function languageInstruction(language: AiLanguage) {
  if (language === 'fil') return 'Reply in Filipino (Tagalog).';
  if (language === 'ceb') return 'Reply in Cebuano (Bisaya).';
  return 'Reply in English.';
}

export const suggestedQuestions: Record<AiLanguage, string[]> = {
  en: [
    'How much did I spend this month?',
    'Am I close to my budget?',
    'What did I spend most on this week?',
    'Give me a daily spending report.',
    'Any unusual spending lately?',
  ],
  fil: [
    'Magkano ang nagastos ko ngayong buwan?',
    'Malapit na ba ako sa budget ko?',
    'Saan ako pinakamalakas gumastos ngayong linggo?',
    'Bigyan mo ako ng daily report.',
    'May kakaibang gastos ba ako?',
  ],
  ceb: [
    'Pila akong nagasto karong bulana?',
    'Duol na ba ko sa akong budget?',
    'Unsa akong pinakadako nga gasto karong semanaha?',
    'Hatagi ko og daily report.',
    'Naa bay katingad-an nga gasto?',
  ],
};

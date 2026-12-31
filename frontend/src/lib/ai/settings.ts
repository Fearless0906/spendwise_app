import AsyncStorage from '@react-native-async-storage/async-storage';

import { aiSettingsSchema, defaultAiSettings, type AiSettings } from './config';

const STORAGE_KEY = 'spendwise:ai-settings';

export async function loadAiSettings(): Promise<AiSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultAiSettings();
    const parsed = aiSettingsSchema.safeParse({ ...defaultAiSettings(), ...JSON.parse(raw) });
    return parsed.success ? parsed.data : defaultAiSettings();
  } catch {
    return defaultAiSettings();
  }
}

export async function saveAiSettings(settings: AiSettings) {
  const parsed = aiSettingsSchema.parse(settings);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  return parsed;
}

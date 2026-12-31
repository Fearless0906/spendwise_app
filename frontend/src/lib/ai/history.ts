import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

const itemSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  offline: z.boolean().optional(),
});
export type ChatHistoryItem = z.infer<typeof itemSchema>;

const keyFor = (userId: string) => `spendwise:ai-chat:${userId}`;

export async function loadChatHistory(userId: string): Promise<ChatHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed = z.array(itemSchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.slice(-40) : [];
  } catch {
    return [];
  }
}

export async function saveChatHistory(userId: string, items: ChatHistoryItem[]) {
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(items.slice(-40)));
}

export async function clearChatHistory(userId: string) {
  await AsyncStorage.removeItem(keyFor(userId));
}

import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url({ message: 'EXPO_PUBLIC_SUPABASE_URL must be a URL' }),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, 'EXPO_PUBLIC_SUPABASE_ANON_KEY is missing'),
});

// Expo only inlines EXPO_PUBLIC_* vars when they're read with static property access.
const parsed = envSchema.safeParse({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

export const env = parsed.success ? parsed.data : null;
export const envError = parsed.success
  ? null
  : parsed.error.issues.map((issue) => issue.message).join('\n');

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { askSpendWise } from '@/lib/ai/chat';
import { defaultAiSettings, type AiSettings } from '@/lib/ai/config';
import { fetchFinanceSnapshot } from '@/lib/ai/snapshot';
import { loadAiSettings, saveAiSettings } from '@/lib/ai/settings';
import { getAiProvider } from '@/lib/ai/provider';
import { useAuth } from '@/providers/auth-provider';

export const aiQueryKeys = {
  settings: ['ai-settings'] as const,
  snapshot: ['ai-finance-snapshot'] as const,
  connection: ['ai-connection'] as const,
};

export function useAiSettings() {
  return useQuery({ queryKey: aiQueryKeys.settings, queryFn: loadAiSettings, staleTime: Infinity });
}

export function useSaveAiSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveAiSettings,
    onSuccess: (settings) => queryClient.setQueryData(aiQueryKeys.settings, settings),
  });
}

export function useFinanceSnapshot(enabled = true) {
  const { session } = useAuth();
  return useQuery({
    queryKey: aiQueryKeys.snapshot,
    queryFn: fetchFinanceSnapshot,
    enabled: enabled && Boolean(session),
  });
}

export function useAiConnection(settings: AiSettings | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...aiQueryKeys.connection, settings?.provider, settings?.baseUrl, settings?.model, settings?.enabled],
    queryFn: () => getAiProvider(settings!.provider).testConnection(settings!),
    enabled: Boolean(settings?.enabled),
    staleTime: 30_000,
    retry: 0,
  });

  const check = useCallback(async () => {
    if (!settings) return null;
    const next = await getAiProvider(settings.provider).testConnection(settings);
    queryClient.setQueryData(
      [...aiQueryKeys.connection, settings.provider, settings.baseUrl, settings.model, settings.enabled],
      next,
    );
    return next;
  }, [queryClient, settings]);

  return { status: query.data ?? null, checking: query.isFetching, check };
}

export function useAskSpendWise() {
  return useMutation({ mutationFn: askSpendWise });
}

export { defaultAiSettings };

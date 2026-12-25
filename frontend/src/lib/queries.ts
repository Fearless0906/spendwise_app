import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from './api';
import type { Profile, Transaction } from './schemas';

export const queryKeys = {
  profile: ['profile'] as const,
  wallets: ['wallets'] as const,
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  transaction: (id: string) => ['transactions', id] as const,
  exportTemplates: ['export-templates'] as const,
  receiptUrl: (path: string) => ['receipt-url', path] as const,
};

type QueryToggle = { enabled?: boolean };

export const useProfile = ({ enabled = true }: QueryToggle = {}) =>
  useQuery({ queryKey: queryKeys.profile, queryFn: api.fetchProfile, enabled });
export const useWallets = ({ enabled = true }: QueryToggle = {}) =>
  useQuery({ queryKey: queryKeys.wallets, queryFn: api.fetchWallets, enabled });
export const useCategories = () =>
  useQuery({ queryKey: queryKeys.categories, queryFn: api.fetchCategories, staleTime: 5 * 60_000 });
export const useTransactions = () =>
  useQuery({ queryKey: queryKeys.transactions, queryFn: api.fetchTransactions });
export const useExportTemplates = () =>
  useQuery({ queryKey: queryKeys.exportTemplates, queryFn: api.fetchExportTemplates });

export function useTransaction(id: string | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.transaction(id ?? ''),
    queryFn: () => api.fetchTransaction(id!),
    enabled: Boolean(id),
    initialData: () =>
      queryClient.getQueryData<Transaction[]>(queryKeys.transactions)?.find((tx) => tx.id === id),
  });
}

export function useReceiptUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.receiptUrl(path ?? ''),
    queryFn: () => api.receiptUrl(path!),
    enabled: Boolean(path),
    staleTime: 5 * 60_000,
  });
}

/** Transactions change wallet balances, so both are refreshed together. */
function useInvalidateLedger() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.wallets }),
    ]);
}

export function useCreateTransaction() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: api.createTransaction, onSuccess: invalidate });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: api.deleteTransaction,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.transaction(id), exact: true });
      return invalidate();
    },
  });
}

export function useSplitTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, parts }: { id: string; parts: number }) => api.splitTransaction(id, parts),
    onSuccess: (rows) => {
      rows.forEach((row) => queryClient.setQueryData(queryKeys.transaction(row.id), row));
      return queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.updateProfile,
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.profile });
      const previous = queryClient.getQueryData<Profile>(queryKeys.profile);
      if (previous) queryClient.setQueryData<Profile>(queryKeys.profile, { ...previous, ...patch });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.profile, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

export function useCreateWallet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createWallet,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.wallets }),
  });
}

export function useDeleteWallet() {
  const invalidate = useInvalidateLedger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteWallet,
    onSuccess: () =>
      Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: queryKeys.profile })]),
  });
}

export function useToggleExportTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.setExportTemplateEnabled(id, enabled),
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.exportTemplates });
      const previous = queryClient.getQueryData<Awaited<ReturnType<typeof api.fetchExportTemplates>>>(
        queryKeys.exportTemplates,
      );
      queryClient.setQueryData(
        queryKeys.exportTemplates,
        previous?.map((template) => (template.id === id ? { ...template, enabled } : template)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      queryClient.setQueryData(queryKeys.exportTemplates, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.exportTemplates }),
  });
}

export function useCreateExportTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createExportTemplate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.exportTemplates }),
  });
}

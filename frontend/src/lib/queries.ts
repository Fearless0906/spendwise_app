import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as api from './api';
import { getBiometricSupport } from './biometrics';
import type { AppNotification, Profile, Transaction } from './schemas';

export const queryKeys = {
  profile: ['profile'] as const,
  wallets: ['wallets'] as const,
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  transaction: (id: string) => ['transactions', id] as const,
  exportTemplates: ['export-templates'] as const,
  transfers: ['transfers'] as const,
  notifications: ['notifications'] as const,
  passkeys: ['passkeys'] as const,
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
export const useTransfers = () => useQuery({ queryKey: queryKeys.transfers, queryFn: api.fetchTransfers });
export const useNotifications = ({ enabled = true }: QueryToggle = {}) =>
  useQuery({ queryKey: queryKeys.notifications, queryFn: api.fetchNotifications, enabled, refetchInterval: 60_000 });
export const useBiometricSupport = () =>
  useQuery({ queryKey: ['biometric-support'], queryFn: getBiometricSupport, staleTime: Infinity });
export const usePasskeys = ({ enabled = true }: QueryToggle = {}) =>
  useQuery({ queryKey: queryKeys.passkeys, queryFn: api.fetchPasskeys, enabled });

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

/** Ledger writes change wallet balances and can raise budget/transfer notifications. */
function useInvalidateLedger() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.transfers }),
      queryClient.invalidateQueries({ queryKey: queryKeys.wallets }),
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
      queryClient.invalidateQueries({ queryKey: ['ai-finance-snapshot'] }),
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
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: ({ id, parts }: { id: string; parts: number }) => api.splitTransaction(id, parts),
    onSuccess: (rows) => {
      rows.forEach((row) => queryClient.setQueryData(queryKeys.transaction(row.id), row));
      return invalidate();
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

export function useSetAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.setAvatar,
    onSuccess: (profile) => queryClient.setQueryData(queryKeys.profile, profile),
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

export function useCreateTransfer() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: api.createTransfer, onSuccess: invalidate });
}

export function useDeleteTransfer() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: api.deleteTransfer, onSuccess: invalidate });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.markNotificationsRead,
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications });
      const previous = queryClient.getQueryData<AppNotification[]>(queryKeys.notifications);
      const readAt = new Date().toISOString();
      queryClient.setQueryData(
        queryKeys.notifications,
        previous?.map((item) => (ids.includes(item.id) && !item.read_at ? { ...item, read_at: readAt } : item)),
      );
      return { previous };
    },
    onError: (_error, _ids, context) => queryClient.setQueryData(queryKeys.notifications, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteNotification,
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications });
      const previous = queryClient.getQueryData<AppNotification[]>(queryKeys.notifications);
      queryClient.setQueryData(
        queryKeys.notifications,
        previous?.filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => queryClient.setQueryData(queryKeys.notifications, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useDeletePasskey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deletePasskey,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.passkeys }),
  });
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { BackAppBar } from '@/components/app-bar';
import { WalletRow } from '@/components/ledger-rows';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { AnimatedNumber } from '@/components/ui/animated-number';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Card, ListCard, SectionHeader } from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { currencySymbol, formatMoney, formatShortDate } from '@/lib/format';
import { useCreateWallet, useDeleteTransfer, useDeleteWallet, useTransfers } from '@/lib/queries';
import {
  walletFormSchema,
  type Transfer,
  type Wallet,
  type WalletFormInput,
  type WalletFormValues,
} from '@/lib/schemas';

const kindOptions: { value: Wallet['kind']; label: string; emoji: string }[] = [
  { value: 'checking', label: 'Checking', emoji: '💳' },
  { value: 'savings', label: 'Savings', emoji: '🏦' },
  { value: 'credit', label: 'Credit Card', emoji: '🏧' },
  { value: 'investment', label: 'Investment', emoji: '📈' },
  { value: 'cash', label: 'Cash', emoji: '💵' },
  { value: 'other', label: 'Other', emoji: '✈️' },
];

/** Manage wallets ("Manage" on the dashboard, "Connected Accounts" in Settings). Not a Stitch screen. */
export default function WalletsScreen() {
  const router = useRouter();
  const toast = useToast();
  const ledger = useLedger();
  const { wallets, currency, totalBalance, transactions } = ledger;
  const createWallet = useCreateWallet();
  const deleteWallet = useDeleteWallet();
  const [pendingDelete, setPendingDelete] = useState<Wallet | null>(null);
  const transfers = useTransfers();
  const deleteTransfer = useDeleteTransfer();
  const [pendingTransfer, setPendingTransfer] = useState<Transfer | null>(null);

  const { control, handleSubmit, reset, setValue, formState } = useForm<WalletFormInput, unknown, WalletFormValues>({
    resolver: zodResolver(walletFormSchema),
    defaultValues: { name: '', kind: 'checking', emoji: '💳', description: '', openingBalance: '0.00' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createWallet.mutateAsync(values);
      toast.show(`${values.name} added`);
      reset();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not add wallet');
    }
  });

  const back = () => (router.canGoBack() ? router.back() : router.navigate('/dashboard'));
  const header = <BackAppBar title="Wallets" onBack={back} />;

  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  const txCount = (walletId: string) => transactions.filter((tx) => tx.wallet_id === walletId).length;
  const transferCount = (walletId: string) =>
    (transfers.data ?? []).filter((t) => t.from_wallet_id === walletId || t.to_wallet_id === walletId).length;
  const walletName = (id: string) => ledger.lookups.wallet.get(id)?.name ?? 'Wallet';
  const recentTransfers = (transfers.data ?? []).slice(0, 10);

  const deleteWalletMessage = (wallet: Wallet) => {
    const moves = transferCount(wallet.id);
    if (moves > 0) {
      return `${wallet.name} has ${moves} transfer${moves === 1 ? '' : 's'}. Delete them under Recent Transfers first so your other wallets keep the right balance.`;
    }
    const count = txCount(wallet.id);
    return count > 0 ? `This also deletes its ${count} transactions.` : 'This wallet has no transactions.';
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
    <Screen header={header}>
      <View className="gap-md">
        <SectionHeader title="Active Wallets" count={wallets.length} />
        <ListCard>
          {wallets.map((wallet) => (
            <WalletRow
              key={wallet.id}
              wallet={wallet}
              currency={currency}
              trailing={
                <View className="flex-row items-center gap-sm">
                  <Text variant="title-md" numeric>
                    {formatMoney(wallet.balance, currency)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${wallet.name}`}
                    onPress={() => setPendingDelete(wallet)}
                    hitSlop={8}
                  >
                    <Icon name="delete_outline" size={20} color="ink-2" />
                  </Pressable>
                </View>
              }
            />
          ))}
        </ListCard>
        <View className="flex-row justify-between px-xs">
          <Text variant="label-md" className="text-ink-2">
            Total balance
          </Text>
          <AnimatedNumber variant="label-md" value={totalBalance} format={(v) => formatMoney(v, currency)} />
        </View>
        {wallets.length > 1 && (
          <Button
            label="Transfer Money"
            icon="swap_horiz"
            variant="soft"
            onPress={() => router.navigate('/transfers/new')}
          />
        )}
      </View>

      {recentTransfers.length > 0 && (
        <View className="gap-md">
          <SectionHeader title="Recent Transfers" count={transfers.data?.length ?? 0} />
          <ListCard>
            {recentTransfers.map((transfer) => (
              <View key={transfer.id} className="flex-row items-center gap-md px-lg py-md">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary/10">
                  <Icon name="swap_horiz" size={20} color="secondary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text variant="title-md" numberOfLines={1}>
                    {walletName(transfer.from_wallet_id)} → {walletName(transfer.to_wallet_id)}
                  </Text>
                  <Text variant="body-sm" numberOfLines={1} className="text-ink-2">
                    {[transfer.note, formatShortDate(transfer.occurred_at)].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text variant="title-md" numeric>
                  {formatMoney(transfer.amount, currency)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete transfer of ${formatMoney(transfer.amount, currency)}`}
                  onPress={() => setPendingTransfer(transfer)}
                  hitSlop={8}
                >
                  <Icon name="delete_outline" size={20} color="ink-2" />
                </Pressable>
              </View>
            ))}
          </ListCard>
        </View>
      )}

      <Card className="gap-lg rounded-xl p-xl">
        <Text variant="title-lg">Add Wallet</Text>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Wallet name"
              placeholder="Travel Fund"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <SelectField
              label="Type"
              value={field.value}
              options={kindOptions.map((k) => ({ value: k.value, label: `${k.emoji}  ${k.label}` }))}
              onChange={(value) => {
                field.onChange(value);
                const kind = kindOptions.find((k) => k.value === value);
                if (kind) setValue('emoji', kind.emoji);
              }}
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <TextField
              label="Description"
              placeholder="Holiday savings · USD"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="openingBalance"
          render={({ field, fieldState }) => (
            <TextField
              label="Starting balance"
              prefix={currencySymbol(currency)}
              suffix={currency}
              keyboardType="numbers-and-punctuation"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              helper="What's in this account today"
              error={fieldState.error?.message}
            />
          )}
        />
        <Button label="Add Wallet" icon="add" loading={formState.isSubmitting} onPress={() => onSubmit()} />
      </Card>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title={`Delete ${pendingDelete?.name ?? 'wallet'}?`}
        message={pendingDelete ? deleteWalletMessage(pendingDelete) : ''}
        confirmLabel="Delete"
        destructive
        loading={deleteWallet.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          try {
            await deleteWallet.mutateAsync(pendingDelete.id);
            toast.show(`${pendingDelete.name} deleted`);
          } catch (error) {
            toast.show(error instanceof Error ? error.message : 'Could not delete wallet');
          }
          setPendingDelete(null);
        }}
      />
      <ConfirmDialog
        visible={pendingTransfer !== null}
        title="Delete transfer?"
        message={
          pendingTransfer
            ? `${formatMoney(pendingTransfer.amount, currency)} goes back to ${walletName(pendingTransfer.from_wallet_id)} and leaves ${walletName(pendingTransfer.to_wallet_id)}.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        loading={deleteTransfer.isPending}
        onCancel={() => setPendingTransfer(null)}
        onConfirm={async () => {
          if (!pendingTransfer) return;
          try {
            await deleteTransfer.mutateAsync(pendingTransfer.id);
            toast.show('Transfer deleted');
          } catch (error) {
            toast.show(error instanceof Error ? error.message : 'Could not delete transfer');
          }
          setPendingTransfer(null);
        }}
      />
    </Screen>
    </KeyboardAvoidingView>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { BackAppBar } from '@/components/app-bar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { currencySymbol, formatMoney } from '@/lib/format';
import { useCreateTransfer } from '@/lib/queries';
import { transferFormSchema, type TransferFormInput, type TransferFormValues } from '@/lib/schemas';

/** Move money between two of the user's wallets. Not a Stitch screen; follows Add Transaction. */
export default function NewTransferScreen() {
  const router = useRouter();
  const toast = useToast();
  const ledger = useLedger();
  const { wallets, currency, profile } = ledger;
  const createTransfer = useCreateTransfer();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, reset, getValues, setValue, formState } = useForm<
    TransferFormInput,
    unknown,
    TransferFormValues
  >({
    resolver: zodResolver(transferFormSchema),
    defaultValues: { amount: '', fromWalletId: '', toWalletId: '', note: '' },
  });
  const [fromWalletId, toWalletId, amountInput] = useWatch({ control, name: ['fromWalletId', 'toWalletId', 'amount'] });

  const defaultFromId = (wallets.find((w) => w.id === profile?.default_wallet_id) ?? wallets[0])?.id ?? '';
  const defaultToId = wallets.find((w) => w.id !== defaultFromId)?.id ?? '';

  useEffect(() => {
    if (getValues('fromWalletId') || !defaultToId) return;
    setValue('fromWalletId', defaultFromId);
    setValue('toWalletId', defaultToId);
  }, [defaultFromId, defaultToId, getValues, setValue]);

  // The screen stays mounted between visits, so restore the default wallets, not just blanks.
  const resetForm = () => {
    reset({ amount: '', note: '', fromWalletId: defaultFromId, toWalletId: defaultToId });
    setSubmitError(null);
  };

  const walletOptions = useMemo(
    () =>
      wallets.map((w) => ({
        value: w.id,
        label: `${w.emoji}  ${w.name}`,
        description: `${formatMoney(w.balance, currency)} available`,
      })),
    [wallets, currency],
  );

  const from = wallets.find((w) => w.id === fromWalletId);
  const to = wallets.find((w) => w.id === toWalletId);
  const amount = transferFormSchema.shape.amount.safeParse(amountInput);
  const moving = amount.success ? amount.data : 0;

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await createTransfer.mutateAsync(values);
      toast.show(`Moved ${formatMoney(values.amount, currency)} to ${to?.name ?? 'wallet'}`);
      resetForm();
      router.navigate('/wallets');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save the transfer');
    }
  });

  const cancel = () => {
    resetForm();
    if (router.canGoBack()) router.back();
    else router.navigate('/wallets');
  };
  const header = <BackAppBar title="Transfer Money" onBack={cancel} />;

  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  if (wallets.length < 2) {
    return (
      <Screen header={header}>
        <EmptyState
          icon="account_balance_wallet"
          title="Add another wallet first"
          body="Transfers move money between two of your wallets."
        />
        <Button label="Manage Wallets" onPress={() => router.navigate('/wallets')} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <Screen header={header} contentClassName="gap-xl">
        <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
          <View className="flex-row items-center justify-between gap-sm">
            <Text variant="title-lg">New Transfer</Text>
            <Badge label="Between your wallets" />
          </View>

          <Controller
            control={control}
            name="amount"
            render={({ field, fieldState }) => (
              <TextField
                label={`Amount (${currency})`}
                prefix={currencySymbol(currency)}
                suffix={currency}
                large
                placeholder="200.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="fromWalletId"
            render={({ field, fieldState }) => (
              <SelectField
                label="From"
                value={field.value}
                options={walletOptions}
                onChange={field.onChange}
                placeholder="Choose a wallet"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="toWalletId"
            render={({ field, fieldState }) => (
              <SelectField
                label="To"
                value={field.value}
                options={walletOptions}
                onChange={field.onChange}
                placeholder="Choose a wallet"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="note"
            render={({ field, fieldState }) => (
              <TextField
                label="Note (optional)"
                placeholder="Monthly saving"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                onSubmitEditing={() => onSubmit()}
                error={fieldState.error?.message}
              />
            )}
          />
        </View>

        {from && to && from.id !== to.id && (
          <View className="gap-md rounded-xl border border-line bg-surface p-lg">
            <Text variant="label-md" className="text-ink-2">
              After this transfer
            </Text>
            {[
              { wallet: from, next: from.balance - moving },
              { wallet: to, next: to.balance + moving },
            ].map(({ wallet, next }) => (
              <View key={wallet.id} className="flex-row items-center justify-between gap-md">
                <Text variant="body-md" numberOfLines={1} className="flex-1">
                  {wallet.emoji} {wallet.name}
                </Text>
                <Text variant="title-md" numeric className={next < 0 ? 'text-danger' : undefined}>
                  {formatMoney(next, currency)}
                </Text>
              </View>
            ))}
            {from.balance - moving < 0 && (
              <View className="flex-row items-center gap-sm">
                <Icon name="warning" size={18} color="warning" />
                <Text variant="body-sm" className="flex-1 text-ink-2">
                  {from.name} will go below zero.
                </Text>
              </View>
            )}
          </View>
        )}

        {submitError && (
          <Text accessibilityRole="alert" variant="body-sm" className="text-danger">
            {submitError}
          </Text>
        )}
        <View className="flex-row gap-sm">
          <Button label="Cancel" variant="secondary" className="px-lg" onPress={cancel} />
          <Button
            label="Transfer"
            icon="swap_horiz"
            className="flex-1"
            loading={formState.isSubmitting || createTransfer.isPending}
            onPress={() => onSubmit()}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

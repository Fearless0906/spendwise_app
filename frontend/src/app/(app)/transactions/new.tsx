import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { BackAppBar } from '@/components/app-bar';
import { CategorySuggestionCard } from '@/components/category-suggestion';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { Button, IconButton } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Card } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useAiSettings } from '@/hooks/use-ai';
import { useLedger } from '@/hooks/use-ledger';
import { suggestCategory } from '@/lib/ai/categorize';
import type { CategorySuggestion } from '@/lib/ai/parse';
import type { NewTransaction } from '@/lib/api';
import { withoutAppLock } from '@/lib/app-lock-pause';
import { currencySymbol, formatMoney } from '@/lib/format';
import { useCreateTransaction } from '@/lib/queries';
import { transactionFormSchema, type TransactionFormInput, type TransactionFormValues } from '@/lib/schemas';

type Receipt = NonNullable<NewTransaction['receipt']>;

export default function AddTransactionScreen() {
  const router = useRouter();
  const toast = useToast();
  const ledger = useLedger();
  const { wallets, categories, currency, totalBalance, profile } = ledger;
  const createTransaction = useCreateTransaction();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const aiSettings = useAiSettings();
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);
  const [suggestionSource, setSuggestionSource] = useState<'model' | 'heuristic' | undefined>();
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);

  const { control, handleSubmit, reset, getValues, setValue, formState } = useForm<
    TransactionFormInput,
    unknown,
    TransactionFormValues
  >({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: { amount: '', walletId: '', categoryId: '', merchant: '' },
  });

  // Prefill the default wallet and first expense category once data arrives.
  useEffect(() => {
    if (!getValues('walletId') && wallets.length > 0) {
      setValue('walletId', profile?.default_wallet_id ?? wallets[0]!.id);
    }
    if (!getValues('categoryId')) {
      const firstExpense = categories.find((c) => !c.is_income);
      if (firstExpense) setValue('categoryId', firstExpense.id);
    }
  }, [wallets, categories, profile?.default_wallet_id, getValues, setValue]);

  const walletOptions = useMemo(
    () =>
      wallets.map((w) => ({
        value: w.id,
        label: `${w.name} (${formatMoney(w.balance, currency)})`,
        description: w.description,
      })),
    [wallets, currency],
  );
  const categoryOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: `${c.emoji}  ${c.name}`,
        description: c.is_income ? 'Recorded as income' : undefined,
      })),
    [categories],
  );

  const merchant = useWatch({ control, name: 'merchant' }) ?? '';
  const amountText = useWatch({ control, name: 'amount' }) ?? '';

  const requestSuggestion = async () => {
    const name = merchant.trim();
    if (!name || !aiSettings.data) return;
    setSuggesting(true);
    setSuggestionError(null);
    try {
      const amount = Number(amountText);
      const result = await suggestCategory({
        merchant: name,
        amount: Number.isFinite(amount) && amount > 0 ? amount : undefined,
        categories,
        settings: aiSettings.data,
      });
      setSuggestion(result.suggestion);
      setSuggestionSource(result.source);
    } catch (error) {
      setSuggestion(null);
      setSuggestionError(error instanceof Error ? error.message : 'Could not suggest a category');
    } finally {
      setSuggesting(false);
    }
  };

  useEffect(() => {
    if (merchant.trim().length < 3 || !aiSettings.data?.enabled) return;
    const handle = setTimeout(() => {
      void requestSuggestion();
    }, 700);
    return () => clearTimeout(handle);
    // requestSuggestion closes over the latest merchant/categories; debounce on those inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant, amountText, categories, aiSettings.data?.enabled, aiSettings.data?.baseUrl, aiSettings.data?.model]);

  const pickReceipt = async (source: 'library' | 'camera') => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    if (source === 'camera' && Platform.OS !== 'web') {
      const permission = await withoutAppLock(() => ImagePicker.requestCameraPermissionsAsync());
      if (!permission.granted) return toast.show('Camera permission is needed to scan receipts');
    }
    const result = await withoutAppLock(() =>
      source === 'camera' && Platform.OS !== 'web'
        ? ImagePicker.launchCameraAsync(options)
        : ImagePicker.launchImageLibraryAsync(options),
    );
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    setReceipt({
      uri: asset.uri,
      mimeType: asset.mimeType ?? 'image/jpeg',
      fileName: asset.fileName ?? `receipt_${Date.now()}.jpg`,
    });
  };

  // The screen stays mounted between visits, so restore the default choices, not just blanks.
  const resetForm = () => {
    reset({
      amount: '',
      merchant: '',
      walletId: profile?.default_wallet_id ?? wallets[0]?.id ?? '',
      categoryId: categories.find((c) => !c.is_income)?.id ?? '',
    });
    setReceipt(null);
    setSubmitError(null);
    setSuggestion(null);
    setSuggestionError(null);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const category = categories.find((c) => c.id === values.categoryId);
    try {
      const tx = await createTransaction.mutateAsync({
        ...values,
        kind: category?.is_income ? 'income' : 'expense',
        receipt,
      });
      toast.show(`Saved ${tx.merchant} · ${formatMoney(tx.amount, currency)}`);
      resetForm();
      router.navigate('/dashboard');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save the transaction');
    }
  });

  const cancel = () => {
    resetForm();
    if (router.canGoBack()) router.back();
    else router.navigate('/dashboard');
  };
  const header = <BackAppBar title="Add Transaction" onBack={cancel} />;

  if (ledger.isLoading || ledger.error) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <Screen header={header} contentClassName="gap-xl">
        <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
          <Text variant="title-lg">New Transaction</Text>

          <Controller
            control={control}
            name="amount"
            render={({ field, fieldState }) => (
              <TextField
                label={`Amount (${currency})`}
                prefix={currencySymbol(currency)}
                suffix={currency}
                large
                placeholder="45.00"
                keyboardType="decimal-pad"
                inputMode="decimal"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                helper="Enter the amount paid or received"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="walletId"
            render={({ field, fieldState }) => (
              <SelectField
                label="Wallet"
                value={field.value}
                options={walletOptions}
                onChange={field.onChange}
                placeholder="Choose a wallet"
                helper="Choose the source of funds"
                error={fieldState.error?.message}
              />
            )}
          />
          <CategorySuggestionCard
            suggestion={suggestion}
            source={suggestionSource}
            loading={suggesting}
            error={suggestionError}
            onRetry={() => void requestSuggestion()}
            onDismiss={() => {
              setSuggestion(null);
              setSuggestionError(null);
            }}
            onApprove={() => {
              const match = categories.find((category) => category.name === suggestion?.category);
              if (match) setValue('categoryId', match.id, { shouldValidate: true });
              setSuggestion(null);
            }}
          />
          <Controller
            control={control}
            name="categoryId"
            render={({ field, fieldState }) => (
              <SelectField
                label="Category"
                value={field.value}
                options={categoryOptions}
                onChange={field.onChange}
                placeholder="Choose a category"
                helper="Categorize your spending"
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="merchant"
            render={({ field, fieldState }) => (
              <TextField
                label="Merchant / Payee"
                placeholder="Whole Foods Market"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                onSubmitEditing={() => onSubmit()}
                helper="Add details about where or why"
                error={fieldState.error?.message}
              />
            )}
          />
        </View>

        <Card className="flex-row items-center justify-between gap-md p-md">
          <View className="min-w-0 flex-1 flex-row items-center gap-md">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
              <Icon name="receipt" size={20} color="ink-2" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="label-lg">Receipt Attachment</Text>
              <Text variant="body-sm" numberOfLines={1} className="text-ink-2">
                {receipt ? `${receipt.fileName} attached` : 'Nothing attached yet'}
              </Text>
            </View>
          </View>
          {receipt ? (
            <Button label="Remove" icon="close" variant="secondary" size="sm" onPress={() => setReceipt(null)} />
          ) : (
            <Button label="Attach" icon="attach_file" variant="secondary" size="sm" onPress={() => pickReceipt('library')} />
          )}
        </Card>

        <View className="gap-md rounded-xl border border-line bg-surface p-lg">
          <View className="flex-row items-center justify-between">
            <Text variant="body-sm" className="text-ink-2">
              Current Balance
            </Text>
            <Text variant="title-md" numeric>
              {formatMoney(totalBalance, currency)}
            </Text>
          </View>
          {submitError && (
            <Text accessibilityRole="alert" variant="body-sm" className="text-danger">
              {submitError}
            </Text>
          )}
          <View className="flex-row items-center gap-sm">
            <IconButton icon="photo_camera" size={44} accessibilityLabel="Scan receipt with camera" onPress={() => pickReceipt('camera')} />
            <Button label="Cancel" variant="secondary" className="px-lg" onPress={cancel} />
            <Button
              label="Save Transaction"
              className="flex-1"
              loading={formState.isSubmitting || createTransaction.isPending}
              onPress={() => onSubmit()}
            />
          </View>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

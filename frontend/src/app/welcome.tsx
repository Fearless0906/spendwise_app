import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModalAppBar } from '@/components/app-bar';
import { LoadingState } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon, type IconName } from '@/components/ui/icon';
import { Card, Dot } from '@/components/ui/primitives';
import { SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { DEFAULT_CURRENCY, currencySymbol, formatMoney, formatMonth } from '@/lib/format';
import { useCategories, useProfile, useUpdateProfile, useWallets } from '@/lib/queries';
import { budgetFormSchema, type BudgetFormInput, type BudgetFormValues, type Wallet } from '@/lib/schemas';
import { useAuth } from '@/providers/auth-provider';

const walletIcon: Record<Wallet['kind'], IconName> = {
  checking: 'account_balance_wallet',
  savings: 'savings',
  credit: 'credit_card',
  investment: 'trending_up',
  cash: 'payments',
  other: 'account_balance',
};

const STEPS = 3;

export default function WelcomeGuideScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useProfile({ enabled: Boolean(session) });
  const wallets = useWallets({ enabled: Boolean(session) });
  const categories = useCategories();
  const updateProfile = useUpdateProfile();
  const [step, setStep] = useState(1);
  const [pickedWalletId, setDefaultWalletId] = useState<string | null>(null);
  const defaultWalletId = pickedWalletId ?? profile.data?.default_wallet_id ?? null;

  const form = useForm<BudgetFormInput, unknown, BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: { monthlyBudget: '' },
  });
  const budgetInput = useWatch({ control: form.control, name: 'monthlyBudget' });

  useEffect(() => {
    if (profile.data && !form.getValues('monthlyBudget')) {
      form.setValue('monthlyBudget', profile.data.monthly_budget.toFixed(2));
    }
  }, [profile.data, form]);

  if (!session) return <Redirect href="/sign-in" />;

  const currency = profile.data?.currency ?? DEFAULT_CURRENCY;
  const parsedBudget = budgetFormSchema.safeParse({ monthlyBudget: budgetInput });
  const budgetPreview = parsedBudget.success ? parsedBudget.data.monthlyBudget : (profile.data?.monthly_budget ?? 0);

  const finish = (patch: { monthly_budget?: number } = {}) => {
    // `mutate` reports failures through `updateProfile.error`, shown above the buttons.
    updateProfile.mutate(
      { ...patch, default_wallet_id: defaultWalletId, onboarded: true },
      { onSuccess: () => router.replace('/dashboard') },
    );
  };

  const next = form.handleSubmit(async ({ monthlyBudget }) => {
    if (step < STEPS) return setStep(step + 1);
    finish({ monthly_budget: monthlyBudget });
  });

  const skip = () => finish();
  const close = () => (profile.data?.onboarded ? router.back() : skip());

  const content = {
    1: {
      eyebrow: 'Monthly Budget Setup',
      title: 'Set Monthly Budget',
      body: `SpendWise will help you stay on track with your ${formatMoney(budgetPreview, currency)} monthly spending limit across all accounts and categories.`,
    },
    2: {
      eyebrow: 'Wallet Setup',
      title: 'Choose Default Wallet',
      body: 'New expenses are paid from this wallet unless you pick another one. You can add more wallets from Settings.',
    },
    3: {
      eyebrow: 'Ready to Track',
      title: 'Track Every Expense',
      body: 'Tap the + button to log a purchase. These categories are ready for you — reports group spending by them.',
    },
  }[step]!;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <ModalAppBar title="Welcome Guide" step={`Step ${step} of ${STEPS}`} stepTone="soft" onClose={close} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-2xl px-page-margin py-xl" keyboardShouldPersistTaps="handled">
        <View className="overflow-hidden rounded-xl border border-line bg-surface-2" style={{ aspectRatio: 4 / 3 }}>
          <Image
            source={require('../../assets/logo.png')}
            accessibilityLabel="SpendWise monthly budget setup illustration"
            style={{ width: '100%', height: '100%' }}
            resizeMode="contain"
          />
        </View>

        <View className="gap-sm">
          <Text variant="label-md" className="text-on-primary-soft">
            {content.eyebrow}
          </Text>
          <Text variant="headline-lg">{content.title}</Text>
          <Text variant="body-md" numeric className="text-ink-2">
            {content.body}
          </Text>
        </View>

        {profile.isPending || wallets.isPending ? (
          <LoadingState />
        ) : step === 1 ? (
          <View accessibilityLabel="Accounts and limits included" className="gap-sm">
            {(wallets.data ?? []).slice(0, 3).map((wallet, index) => (
              <Card key={wallet.id} className="flex-row items-center justify-between gap-md p-md">
                <View className="flex-1 flex-row items-center gap-md">
                  <View
                    className={`h-10 w-10 items-center justify-center rounded-full ${index === 0 ? 'bg-primary-soft' : 'bg-surface-2'}`}
                  >
                    <Icon name={walletIcon[wallet.kind]} size={20} color={index === 0 ? 'on-primary-soft' : 'ink'} />
                  </View>
                  <View className="flex-1">
                    <Text variant="title-md">{wallet.name}</Text>
                    <Text variant="body-sm" className="text-ink-2" numberOfLines={1}>
                      {wallet.description || wallet.kind}
                    </Text>
                  </View>
                </View>
                <Text variant="title-md" numeric>
                  {formatMoney(wallet.balance, currency)}
                </Text>
              </Card>
            ))}
            <View className="gap-md rounded-lg border border-primary/30 bg-primary-soft/50 p-md">
              <View className="flex-row items-center gap-md">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
                  <Icon name="tune" size={20} color="on-primary" />
                </View>
                <View className="flex-1">
                  <Text variant="title-md">Monthly Limit</Text>
                  <Text variant="body-sm" className="text-on-primary-soft">
                    Target spending cap for {formatMonth(new Date())}
                  </Text>
                </View>
              </View>
              <Controller
                control={form.control}
                name="monthlyBudget"
                render={({ field, fieldState }) => (
                  <TextField
                    label="Monthly budget"
                    prefix={currencySymbol(currency)}
                    suffix={currency}
                    large
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </View>
          </View>
        ) : step === 2 ? (
          <View className="gap-sm">
            {(wallets.data ?? []).map((wallet) => (
              <SheetOption
                key={wallet.id}
                label={wallet.name}
                description={`${wallet.description || wallet.kind} · ${formatMoney(wallet.balance, currency)}`}
                selected={wallet.id === defaultWalletId}
                onPress={() => setDefaultWalletId(wallet.id)}
                leading={<Icon name={walletIcon[wallet.kind]} size={20} color="ink" />}
              />
            ))}
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-sm">
            {(categories.data ?? []).map((category) => (
              <View
                key={category.id}
                className="flex-row items-center gap-xs rounded-full border border-line bg-surface-2 px-md py-sm"
              >
                <Dot tone={category.color} />
                <Text variant="label-md">
                  {category.emoji} {category.name}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {updateProfile.error && (
        <Text accessibilityRole="alert" variant="body-sm" className="px-page-margin py-sm text-danger">
          {updateProfile.error.message}
        </Text>
      )}
      <View
        className="flex-row items-center gap-md border-t border-line bg-surface px-page-margin py-lg"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        {step > 1 ? (
          <Button label="Back" variant="secondary" onPress={() => setStep(step - 1)} />
        ) : (
          <Button label="Skip" variant="secondary" onPress={skip} disabled={updateProfile.isPending} />
        )}
        <Button
          label={step < STEPS ? 'Next Step' : 'Continue to Dashboard'}
          trailingIcon="arrow_forward"
          className="flex-1"
          loading={updateProfile.isPending}
          onPress={() => next()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

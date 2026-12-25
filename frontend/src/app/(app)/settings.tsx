import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { TitleAppBar } from '@/components/app-bar';
import { Avatar } from '@/components/avatar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon, type IconName } from '@/components/ui/icon';
import { Badge, Checkbox, ListCard } from '@/components/ui/primitives';
import { ConfirmDialog, Sheet, SheetOption } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import {
  authenticate,
  biometricSignInEmail,
  clearBiometricCredentials,
  saveBiometricCredentials,
} from '@/lib/biometrics';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney } from '@/lib/format';
import { passkeysSupported, passkeyUnsupportedReason, registerPasskey } from '@/lib/passkeys';
import {
  queryKeys,
  useBiometricSupport,
  useCreateExportTemplate,
  useDeletePasskey,
  useExportTemplates,
  usePasskeys,
  useToggleExportTemplate,
  useUpdateProfile,
} from '@/lib/queries';
import {
  signInSchema,
  templateFormSchema,
  type Profile,
  type TemplateFormValues,
} from '@/lib/schemas';
import { supabase } from '@/lib/supabase';
import { forgetRememberedAccount, useAuth } from '@/providers/auth-provider';

const CURRENCIES = [
  { code: 'USD', label: 'US Dollar' },
  { code: 'EUR', label: 'Euro' },
  { code: 'GBP', label: 'British Pound' },
  { code: 'PHP', label: 'Philippine Peso' },
  { code: 'JPY', label: 'Japanese Yen' },
  { code: 'AUD', label: 'Australian Dollar' },
  { code: 'CAD', label: 'Canadian Dollar' },
  { code: 'SGD', label: 'Singapore Dollar' },
];

const templateIcons: Record<string, IconName> = {
  'table-chart': 'table_chart',
  receipt: 'receipt',
  'shopping-bag': 'shopping_bag',
  'credit-card': 'credit_card',
  autorenew: 'autorenew',
  flight: 'flight',
  work: 'work',
  savings: 'savings',
};

function currencyLabel(code: string) {
  const symbol = new Intl.NumberFormat('en-US', { style: 'currency', currency: code })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value;
  return symbol && symbol !== code ? `${code} (${symbol})` : code;
}

function SettingRow({
  title,
  description,
  value,
  valueTone = 'ink',
  onPress,
  destructive,
  toggle,
  disabled,
}: {
  title: string;
  description: string;
  value?: string;
  valueTone?: 'ink' | 'soft';
  onPress?: () => void;
  destructive?: boolean;
  toggle?: { checked: boolean; onChange: (next: boolean) => void };
  /** Shown dimmed with its description explaining why; presses still reach onChange/onPress. */
  disabled?: boolean;
}) {
  const content = (
    <View className={cn('flex-row items-center justify-between gap-md px-lg py-md', disabled && 'opacity-50')}>
      <View className="min-w-0 flex-1">
        <Text variant="title-md" className={destructive ? 'text-danger' : 'text-ink'}>
          {title}
        </Text>
        <Text variant="body-sm" numeric className="text-ink-2">
          {description}
        </Text>
      </View>
      {toggle ? (
        <Checkbox checked={toggle.checked} onChange={toggle.onChange} accessibilityLabel={title} />
      ) : (
        <View className="flex-row items-center gap-xs">
          {value && (
            <Text variant="label-md" className={valueTone === 'soft' ? 'text-on-primary-soft' : 'text-ink'}>
              {value}
            </Text>
          )}
          <Icon name="chevron_right" size={18} color={valueTone === 'soft' ? 'on-primary-soft' : 'ink-2'} />
        </View>
      )}
    </View>
  );
  if (toggle) {
    return (
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: toggle.checked }} onPress={() => toggle.onChange(!toggle.checked)}>
        {content}
      </Pressable>
    );
  }
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} className="active:bg-surface-2/60">
      {content}
    </Pressable>
  ) : (
    content
  );
}

function GroupTitle({ title }: { title: string }) {
  return (
    <Text variant="label-md" className="px-xs uppercase tracking-wider text-ink-2">
      {title}
    </Text>
  );
}

type SheetKind = 'currency' | 'wallet' | 'format' | 'template' | 'biometric' | 'passkeys' | null;

const passwordSchema = signInSchema.pick({ password: true });

export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { session, signOut } = useAuth();
  const ledger = useLedger();
  const { profile, wallets, transactions, totalBalance, currency, lookups } = ledger;
  const templates = useExportTemplates();
  const toggleTemplate = useToggleExportTemplate();
  const createTemplate = useCreateExportTemplate();
  const updateProfile = useUpdateProfile();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const biometrics = useBiometricSupport();
  const biometricLabel = biometrics.data?.label ?? 'Face ID';
  const biometricsAvailable = biometrics.data?.available === true;
  const [biometricEmail, setBiometricEmail] = useState<string | null>(null);
  const canUsePasskeys = passkeysSupported();
  const passkeys = usePasskeys({ enabled: canUsePasskeys });
  const deletePasskey = useDeletePasskey();
  const [addingPasskey, setAddingPasskey] = useState(false);

  useEffect(() => {
    biometricSignInEmail().then(setBiometricEmail);
  }, []);

  const passwordForm = useForm<{ password: string }>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  });

  const templateForm = useForm<TemplateFormValues>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: { name: '' },
  });

  const update = (patch: Partial<Omit<Profile, 'id'>>, message?: string) =>
    updateProfile.mutate(patch, {
      onSuccess: () => message && toast.show(message),
      onError: (error) => toast.show(error.message),
    });

  const addTemplate = templateForm.handleSubmit(async ({ name }) => {
    await createTemplate.mutateAsync(name);
    templateForm.reset();
    setSheet(null);
    toast.show(`Template “${name}” created`);
  });

  const email = session?.user.email ?? '';
  const biometricSignInOn = biometricsAvailable && biometricEmail !== null && biometricEmail === email;

  const enableBiometricSignIn = passwordForm.handleSubmit(async ({ password }) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return passwordForm.setError('password', { message: error.message });
    if (!(await authenticate(`Confirm to use ${biometricLabel} for sign-in`))) return;
    await saveBiometricCredentials({ email, password });
    setBiometricEmail(email);
    passwordForm.reset();
    setSheet(null);
    toast.show(`${biometricLabel} sign-in is on`);
  });

  const setBiometricSignIn = async (on: boolean) => {
    if (!biometricsAvailable) return toast.show(biometrics.data?.reason ?? `${biometricLabel} isn’t available`);
    if (on) return setSheet('biometric');
    await clearBiometricCredentials();
    setBiometricEmail(null);
    toast.show(`${biometricLabel} sign-in is off`);
  };

  const setBiometricLock = async (on: boolean) => {
    if (!biometricsAvailable) return toast.show(biometrics.data?.reason ?? `${biometricLabel} isn’t available`);
    if (on && !(await authenticate(`Confirm to turn on ${biometricLabel} lock`))) return;
    update({ biometric_lock: on }, on ? `SpendWise now locks with ${biometricLabel}` : 'App lock is off');
  };

  const addPasskey = async () => {
    setAddingPasskey(true);
    try {
      await registerPasskey();
      await queryClient.invalidateQueries({ queryKey: queryKeys.passkeys });
      toast.show('Passkey added — use it next time you sign in');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.show(/cancel|abort|not ?allowed/i.test(message) ? 'Passkey setup was cancelled' : message);
    } finally {
      setAddingPasskey(false);
    }
  };

  const header = <TitleAppBar title="Settings" />;
  if (ledger.isLoading || ledger.error || !profile) {
    return (
      <Screen header={header}>
        {ledger.error ? <ErrorState error={ledger.error} onRetry={ledger.refetch} /> : <LoadingState />}
      </Screen>
    );
  }

  const name = profile.full_name || session?.user.email?.split('@')[0] || 'You';
  const defaultWallet = profile.default_wallet_id ? lookups.wallet.get(profile.default_wallet_id) : undefined;
  const recurringCount = new Set(transactions.filter((tx) => tx.status === 'recurring').map((tx) => tx.merchant)).size;
  const cachedQueries = queryClient.getQueryCache().getAll().length;

  return (
    <Screen header={header}>
      <View className="flex-row items-center justify-between gap-md rounded-lg border border-line bg-surface p-lg">
        <View className="min-w-0 flex-1 flex-row items-center gap-md">
          <Avatar name={name} uri={profile.avatar_url} size={48} />
          <View className="min-w-0 flex-1">
            <Text variant="title-lg" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="body-sm" numeric numberOfLines={1} className="text-ink-2">
              {session?.user.email} · {formatMoney(totalBalance, currency)}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setConfirmSignOut(true)}
          className="rounded-full border border-line bg-surface-2 px-md py-xs active:bg-primary-soft"
        >
          <Text variant="label-md">Sign Out</Text>
        </Pressable>
      </View>

      <View className="gap-md">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-sm">
            <Text variant="title-lg">Saved Export Templates</Text>
            <Badge label={String(templates.data?.length ?? 0)} />
          </View>
          <Button label="New Template" icon="add" variant="soft" size="sm" onPress={() => setSheet('template')} />
        </View>
        {templates.isPending ? (
          <LoadingState />
        ) : (
          <ListCard>
            {(templates.data ?? []).map((template) => (
              <Pressable
                key={template.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: template.enabled }}
                onPress={() => toggleTemplate.mutate({ id: template.id, enabled: !template.enabled })}
                className="flex-row items-center justify-between gap-md px-lg py-md"
              >
                <View className="flex-1 flex-row items-center gap-md">
                  <Icon name={templateIcons[template.icon] ?? 'description'} size={20} color="ink-2" />
                  <Text variant="body-md" className="flex-1">
                    {template.name}
                  </Text>
                </View>
                <Checkbox
                  checked={template.enabled}
                  onChange={(enabled) => toggleTemplate.mutate({ id: template.id, enabled })}
                  accessibilityLabel={template.name}
                />
              </Pressable>
            ))}
          </ListCard>
        )}
      </View>

      <View className="gap-lg">
        <View className="gap-sm">
          <GroupTitle title="Preferences" />
          <ListCard>
            <SettingRow
              title="Currency"
              description="Default currency for SpendWise"
              value={currencyLabel(profile.currency)}
              onPress={() => setSheet('currency')}
            />
            <SettingRow
              title="Default Wallet"
              description="Account debited for quick transactions"
              value={defaultWallet?.name ?? 'None'}
              onPress={() => setSheet('wallet')}
            />
            <SettingRow
              title="Monthly Budget Alert"
              description="Notify at 80% and 100% of your budget"
              toggle={{ checked: profile.budget_alert, onChange: (budget_alert) => update({ budget_alert }) }}
            />
          </ListCard>
        </View>

        <View className="gap-sm">
          <GroupTitle title="Account" />
          <ListCard>
            <SettingRow
              title="Biometric Lock"
              description={
                biometricsAvailable
                  ? `Require ${biometricLabel} when SpendWise opens`
                  : (biometrics.data?.reason ?? 'Checking this device…')
              }
              disabled={!biometricsAvailable}
              toggle={{ checked: biometricsAvailable && profile.biometric_lock, onChange: setBiometricLock }}
            />
            <SettingRow
              title={`${biometricLabel} Sign-In`}
              description={
                biometricsAvailable
                  ? 'Sign in without typing your password'
                  : (biometrics.data?.reason ?? 'Checking this device…')
              }
              disabled={!biometricsAvailable}
              toggle={{ checked: biometricSignInOn, onChange: setBiometricSignIn }}
            />
            <SettingRow
              title="Passkeys"
              description={canUsePasskeys ? 'Sign in with this device’s screen lock' : passkeyUnsupportedReason}
              value={canUsePasskeys ? `${passkeys.data?.length ?? 0} saved` : undefined}
              valueTone="soft"
              disabled={!canUsePasskeys}
              onPress={() => (canUsePasskeys ? setSheet('passkeys') : toast.show(passkeyUnsupportedReason))}
            />
            <SettingRow
              title="Connected Accounts"
              description={wallets.map((w) => w.name).join(', ') || 'No wallets yet'}
              value={`${wallets.length} active`}
              valueTone="soft"
              onPress={() => router.navigate('/wallets')}
            />
            <SettingRow
              title="Recurring Bills"
              description="Scheduled monthly payments"
              value={`${recurringCount} active`}
              onPress={() => router.navigate('/history')}
            />
          </ListCard>
        </View>

        <View className="gap-sm">
          <GroupTitle title="Data" />
          <ListCard>
            <SettingRow
              title="Export Format"
              description="Default format for generated reports"
              value={profile.export_format.toUpperCase()}
              onPress={() => setSheet('format')}
            />
            <SettingRow
              title="Welcome Guide"
              description={`Review ${formatMoney(profile.monthly_budget, currency)} budget setup`}
              value="Open"
              valueTone="soft"
              onPress={() => router.push('/welcome')}
            />
            <SettingRow
              title="Clear Cached Data"
              description={`Drop ${cachedQueries} cached queries and re-sync`}
              destructive
              onPress={() => setConfirmClear(true)}
            />
          </ListCard>
        </View>
      </View>

      <Sheet visible={sheet === 'currency'} title="Currency" onClose={() => setSheet(null)}>
        {CURRENCIES.map((c) => (
          <SheetOption
            key={c.code}
            label={currencyLabel(c.code)}
            description={c.label}
            selected={profile.currency === c.code}
            onPress={() => {
              update({ currency: c.code }, `Currency set to ${c.code}`);
              setSheet(null);
            }}
          />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'wallet'} title="Default Wallet" onClose={() => setSheet(null)}>
        {wallets.map((wallet) => (
          <SheetOption
            key={wallet.id}
            label={`${wallet.emoji}  ${wallet.name}`}
            description={formatMoney(wallet.balance, currency)}
            selected={profile.default_wallet_id === wallet.id}
            onPress={() => {
              update({ default_wallet_id: wallet.id }, `${wallet.name} is now your default wallet`);
              setSheet(null);
            }}
          />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'format'} title="Export Format" onClose={() => setSheet(null)}>
        {(['csv', 'json'] as const).map((format) => (
          <SheetOption
            key={format}
            label={format.toUpperCase()}
            description={format === 'csv' ? 'Opens in spreadsheets' : 'Structured data for other tools'}
            selected={profile.export_format === format}
            onPress={() => {
              update({ export_format: format });
              setSheet(null);
            }}
          />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'template'} title="New Template" onClose={() => setSheet(null)}>
        <Controller
          control={templateForm.control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label="Template name"
              placeholder="Quarterly Tax Summary"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              onSubmitEditing={() => addTemplate()}
              error={fieldState.error?.message}
              autoFocus
            />
          )}
        />
        <Button label="Save Template" className={cn('mt-sm')} loading={createTemplate.isPending} onPress={() => addTemplate()} />
      </Sheet>

      <Sheet visible={sheet === 'biometric'} title={`${biometricLabel} Sign-In`} onClose={() => setSheet(null)}>
        <Text variant="body-sm" className="text-ink-2">
          Confirm your password. It is stored in this device’s secure keychain and only released after {biometricLabel}{' '}
          succeeds.
        </Text>
        <Controller
          control={passwordForm.control}
          name="password"
          render={({ field, fieldState }) => (
            <TextField
              label="Password"
              icon="lock"
              secureToggle
              autoComplete="current-password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              onSubmitEditing={() => enableBiometricSignIn()}
              error={fieldState.error?.message}
              autoFocus
            />
          )}
        />
        <Button
          label={`Turn On ${biometricLabel}`}
          icon={biometrics.data?.icon ?? 'face'}
          className="mt-sm"
          loading={passwordForm.formState.isSubmitting}
          onPress={() => enableBiometricSignIn()}
        />
      </Sheet>

      <Sheet visible={sheet === 'passkeys'} title="Passkeys" onClose={() => setSheet(null)}>
        <Text variant="body-sm" className="text-ink-2">
          Passkeys let you sign in with your fingerprint, face or screen lock instead of a password.
        </Text>
        {(passkeys.data ?? []).map((passkey) => (
          <View key={passkey.id} className="flex-row items-center gap-md rounded-md border border-line px-lg py-md">
            <Icon name="passkey" size={20} color="on-primary-soft" />
            <View className="min-w-0 flex-1">
              <Text variant="title-md" numberOfLines={1}>
                {passkey.friendly_name || 'Passkey'}
              </Text>
              <Text variant="body-sm" className="text-ink-2">
                Added {formatDate(passkey.created_at)}
                {passkey.last_used_at ? ` · last used ${formatDate(passkey.last_used_at)}` : ''}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${passkey.friendly_name || 'passkey'}`}
              onPress={() =>
                deletePasskey.mutate(passkey.id, {
                  onSuccess: () => toast.show('Passkey removed'),
                  onError: (error) => toast.show(error.message),
                })
              }
              hitSlop={8}
            >
              <Icon name="delete_outline" size={20} color="ink-2" />
            </Pressable>
          </View>
        ))}
        <Button label="Add a Passkey" icon="add" className="mt-sm" loading={addingPasskey} onPress={addPasskey} />
      </Sheet>

      <ConfirmDialog
        visible={confirmClear}
        title="Clear cached data?"
        message="Cached balances and transactions on this device are discarded and fetched again from your account."
        confirmLabel="Clear"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await forgetRememberedAccount();
          queryClient.clear();
          toast.show('Cache cleared');
        }}
      />

      <ConfirmDialog
        visible={confirmSignOut}
        title="Sign out?"
        message={`Sign back in with your password${biometricSignInOn ? ` or ${biometricLabel}` : ''}${
          (passkeys.data?.length ?? 0) > 0 ? ' or a passkey' : ''
        }.`}
        confirmLabel="Sign Out"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={async () => {
          setConfirmSignOut(false);
          await signOut();
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}

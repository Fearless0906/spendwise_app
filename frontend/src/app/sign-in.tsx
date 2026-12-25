import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PostAuthRedirect } from '@/components/post-auth-redirect';
import { useToast } from '@/components/toast';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Checkbox } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import {
  biometricSignInEmail,
  clearBiometricCredentials,
  saveBiometricCredentials,
  unlockBiometricCredentials,
} from '@/lib/biometrics';
import { firstName, formatMoney } from '@/lib/format';
import { passkeysSupported, passkeyUnsupportedReason, signInWithPasskey } from '@/lib/passkeys';
import { useBiometricSupport } from '@/lib/queries';
import { signInSchema, type SignInValues } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';
import { loadRememberedAccount, useAuth, type RememberedAccount } from '@/providers/auth-provider';

export default function SignInScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [account, setAccount] = useState<RememberedAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const biometrics = useBiometricSupport();
  const [biometricEmail, setBiometricEmail] = useState<string | null>(null);
  const [useBiometricsNextTime, setUseBiometricsNextTime] = useState(false);
  const [quickSignIn, setQuickSignIn] = useState<'biometric' | 'passkey' | null>(null);

  const { control, handleSubmit, setValue, getValues, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    loadRememberedAccount().then((remembered) => {
      setAccount(remembered);
      if (remembered && !getValues('email')) setValue('email', remembered.email);
    });
  }, [getValues, setValue]);

  useEffect(() => {
    biometricSignInEmail().then(setBiometricEmail);
  }, []);

  if (session) return <PostAuthRedirect />;

  const biometricLabel = biometrics.data?.label ?? 'Face ID';
  const canOfferBiometrics = biometrics.data?.available === true;

  const onSubmit = handleSubmit(async (values) => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) return setAuthError(error.message);
    // Keep the saved credentials current when the enrolled account signs in with a new password.
    if (canOfferBiometrics && (useBiometricsNextTime || biometricEmail === values.email)) {
      await saveBiometricCredentials(values);
    }
  });

  const biometricSignIn = async () => {
    if (!canOfferBiometrics) return toast.show(biometrics.data?.reason ?? `${biometricLabel} isn’t available`);
    if (!biometricEmail) {
      return toast.show(`Sign in with your password once and tick “Use ${biometricLabel}” to turn this on`);
    }
    setAuthError(null);
    setQuickSignIn('biometric');
    try {
      const credentials = await unlockBiometricCredentials('Sign in to SpendWise');
      if (!credentials) return;
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) {
        await clearBiometricCredentials();
        setBiometricEmail(null);
        setAuthError(`${biometricLabel} sign-in failed (${error.message}). Sign in with your password to set it up again.`);
      }
    } finally {
      setQuickSignIn(null);
    }
  };

  const passkeySignIn = async () => {
    if (!passkeysSupported()) return toast.show(passkeyUnsupportedReason);
    setAuthError(null);
    setQuickSignIn('passkey');
    try {
      await signInWithPasskey();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setAuthError(
        /cancel|abort|not ?allowed/i.test(message)
          ? 'Passkey sign-in was cancelled, or no SpendWise passkey is saved on this device.'
          : `Passkey sign-in failed: ${message}`,
      );
    } finally {
      setQuickSignIn(null);
    }
  };

  const forgotPassword = async () => {
    const email = signInSchema.shape.email.safeParse(getValues('email'));
    if (!email.success) return setAuthError('Enter your email above, then tap “Forgot password?”');
    const { error } = await supabase.auth.resetPasswordForEmail(email.data);
    if (error) setAuthError(error.message);
    else toast.show(`Password reset link sent to ${email.data}`);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-surface-2">
      <ScrollView
        contentContainerClassName="flex-grow justify-center gap-2xl px-lg py-2xl"
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-md">
          <View className="h-14 w-14 items-center justify-center rounded-xl bg-primary shadow-sm">
            <Icon name="account_balance_wallet" size={28} color="on-primary" filled />
          </View>
          <View className="items-center gap-xs">
            <Text variant="label-md" className="uppercase tracking-wide text-on-primary-soft">
              SpendWise
            </Text>
            <Text variant="display-lg-mobile" className="text-center">
              {account ? `Welcome Back, ${firstName(account.name)}` : 'Welcome Back'}
            </Text>
            <Text variant="body-md" numeric className="text-center text-ink-2">
              {account
                ? `Sign in to manage your ${formatMoney(account.balance, account.currency)} balance`
                : 'Sign in to manage your wallets and budget'}
            </Text>
          </View>
        </View>

        <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
          {account && (
            <View className="flex-row items-center gap-md rounded-lg border border-primary/20 bg-primary-soft/50 p-md">
              <Avatar name={account.name} size={44} />
              <View className="min-w-0 flex-1">
                <Text variant="title-md">{account.name}</Text>
                <Text variant="body-sm" numeric className="text-on-primary-soft">
                  {account.currency} Account · {formatMoney(account.balance, account.currency)}
                </Text>
              </View>
              <Icon name="verified_user" size={20} color="on-primary-soft" />
            </View>
          )}

          <View className="gap-lg">
            <Controller
              control={control}
              name="email"
              render={({ field }) => (
                <TextField
                  label="Email Address"
                  icon="mail"
                  placeholder="alex@spendwise.app"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  inputMode="email"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={formState.errors.email?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field }) => (
                <TextField
                  label="Password"
                  icon="lock"
                  placeholder="••••••••••••"
                  secureToggle
                  autoComplete="current-password"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onSubmitEditing={() => onSubmit()}
                  returnKeyType="go"
                  error={formState.errors.password?.message}
                  labelAccessory={
                    <Pressable accessibilityRole="link" onPress={forgotPassword} hitSlop={8}>
                      <Text variant="label-sm" className="text-on-primary-soft">
                        Forgot password?
                      </Text>
                    </Pressable>
                  }
                />
              )}
            />
            {canOfferBiometrics && biometricEmail === null && (
              <Pressable
                accessible={false}
                onPress={() => setUseBiometricsNextTime((value) => !value)}
                className="flex-row items-center gap-sm"
              >
                <Checkbox
                  checked={useBiometricsNextTime}
                  onChange={setUseBiometricsNextTime}
                  accessibilityLabel={`Use ${biometricLabel} to sign in next time`}
                />
                <Text variant="body-sm" className="flex-1 text-ink-2">
                  Use {biometricLabel} to sign in next time
                </Text>
              </Pressable>
            )}
            {authError && (
              <View accessibilityRole="alert" className="flex-row items-center gap-sm rounded-md bg-danger/10 px-md py-sm">
                <Icon name="error_outline" size={18} color="danger" />
                <Text variant="body-sm" className="flex-1 text-danger">
                  {authError}
                </Text>
              </View>
            )}
            <Button label="Sign In" trailingIcon="arrow_forward" loading={formState.isSubmitting} onPress={() => onSubmit()} />
          </View>

          <View className="flex-row items-center py-xs">
            <View className="h-px flex-1 bg-line" />
            <Text variant="label-sm" className="px-md text-ink-2">
              or continue with
            </Text>
            <View className="h-px flex-1 bg-line" />
          </View>

          <View className="flex-row gap-md">
            <Button
              label={biometricLabel}
              icon={biometrics.data?.icon ?? 'face'}
              variant="secondary"
              className="flex-1 px-lg"
              loading={quickSignIn === 'biometric'}
              disabled={quickSignIn !== null}
              onPress={biometricSignIn}
            />
            <Button
              label="Passkey"
              icon="passkey"
              variant="secondary"
              className="flex-1 px-lg"
              loading={quickSignIn === 'passkey'}
              disabled={quickSignIn !== null}
              onPress={passkeySignIn}
            />
          </View>
        </View>

        <View className="flex-row flex-wrap items-center justify-center">
          <Text variant="body-sm" className="text-ink-2">
            New to SpendWise?
          </Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/sign-up')} className="ml-xs" hitSlop={8}>
            <Text variant="label-lg" className="text-on-primary-soft">
              Create an Account
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

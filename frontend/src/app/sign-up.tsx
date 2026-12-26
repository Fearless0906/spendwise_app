import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/brand-logo';
import { PostAuthRedirect } from '@/components/post-auth-redirect';
import { VerifyEmail } from '@/components/verify-email';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { emailRedirectTo } from '@/lib/email-redirect';
import { signUpSchema, type SignUpValues } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

/** Not in the Stitch export; built from the Sign In screen's layout so new users can register. */
export default function SignUpScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  if (session) return <PostAuthRedirect />;

  const onSubmit = handleSubmit(async ({ fullName, email, password }) => {
    setMessage(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: emailRedirectTo() },
    });
    if (error) return setMessage(error.message);
    if (data.session) return;
    // For an address that already has an account, Supabase sends nothing and returns no identities.
    if (data.user?.identities?.length === 0) return setMessage('That email already has an account. Sign in instead.');
    setVerifyEmail(email);
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-surface-2">
      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerClassName="flex-grow justify-center gap-2xl px-lg py-2xl"
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-md">
          <BrandLogo size={96} />
          <View className="items-center gap-xs">
            <Text variant="label-md" className="uppercase tracking-wide text-on-primary-soft">
              SpendWise
            </Text>
            <Text variant="display-lg-mobile" className="text-center">
              Create Your Account
            </Text>
            <Text variant="body-md" className="text-center text-ink-2">
              Start tracking budgets, wallets and expenses in minutes
            </Text>
          </View>
        </View>

        <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
          {verifyEmail ? (
            <VerifyEmail email={verifyEmail} onBack={() => setVerifyEmail(null)} />
          ) : (
            <>
            <Controller
              control={control}
              name="fullName"
              render={({ field }) => (
                <TextField
                  label="Full Name"
                  icon="person"
                  placeholder="Alex Morgan"
                  autoComplete="name"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={formState.errors.fullName?.message}
                />
              )}
            />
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
                  placeholder="At least 6 characters"
                  secureToggle
                  autoComplete="new-password"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onSubmitEditing={() => onSubmit()}
                  error={formState.errors.password?.message}
                />
              )}
            />
            {message && (
              <View accessibilityRole="alert" className="flex-row items-center gap-sm rounded-md bg-danger/10 px-md py-sm">
                <Icon name="error_outline" size={18} color="danger" />
                <Text variant="body-sm" className="flex-1 text-danger">
                  {message}
                </Text>
              </View>
            )}
            <Button label="Create Account" trailingIcon="arrow_forward" loading={formState.isSubmitting} onPress={() => onSubmit()} />
            </>
          )}
        </View>

        <View className="flex-row flex-wrap items-center justify-center">
          <Text variant="body-sm" className="text-ink-2">
            Already have an account?
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
            className="ml-xs"
            hitSlop={8}
          >
            <Text variant="label-lg" className="text-on-primary-soft">
              Sign In
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

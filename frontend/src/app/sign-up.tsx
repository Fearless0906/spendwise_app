import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PostAuthRedirect } from '@/components/post-auth-redirect';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { signUpSchema, type SignUpValues } from '@/lib/schemas';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

/** Not in the Stitch export; built from the Sign In screen's layout so new users can register. */
export default function SignUpScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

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
      options: { data: { full_name: fullName } },
    });
    if (error) return setMessage({ tone: 'error', text: error.message });
    if (!data.session) {
      setMessage({ tone: 'info', text: `Check ${email} for a confirmation link, then sign in.` });
    }
  });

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
              Create Your Account
            </Text>
            <Text variant="body-md" className="text-center text-ink-2">
              Start tracking budgets, wallets and expenses in minutes
            </Text>
          </View>
        </View>

        <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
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
            <View
              accessibilityRole="alert"
              className={`flex-row items-center gap-sm rounded-md px-md py-sm ${
                message.tone === 'error' ? 'bg-danger/10' : 'bg-primary-soft'
              }`}
            >
              <Icon
                name={message.tone === 'error' ? 'error_outline' : 'mark_email_read'}
                size={18}
                color={message.tone === 'error' ? 'danger' : 'on-primary-soft'}
              />
              <Text variant="body-sm" className={`flex-1 ${message.tone === 'error' ? 'text-danger' : 'text-on-primary-soft'}`}>
                {message.text}
              </Text>
            </View>
          )}
          <Button label="Create Account" trailingIcon="arrow_forward" loading={formState.isSubmitting} onPress={() => onSubmit()} />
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

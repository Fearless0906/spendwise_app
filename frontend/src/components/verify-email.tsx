import { useState } from 'react';
import { View } from 'react-native';

import { Button, LinkButton } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Text } from '@/components/ui/text';
import { emailRedirectTo } from '@/lib/email-redirect';
import { supabase } from '@/lib/supabase';

/**
 * Confirms a new account with the code from the email. A correct code signs the user in,
 * and the screen showing this redirects once the session arrives.
 */
export function VerifyEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const verify = async () => {
    // Supabase codes are 6 to 10 digits, depending on the project's setting.
    if (!/^\d{6,10}$/.test(code)) return setMessage({ error: true, text: 'Enter the code from your email' });
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) setMessage({ error: true, text: error.message });
    setBusy(false);
  };

  const resend = async () => {
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: emailRedirectTo() } });
    setMessage(error ? { error: true, text: error.message } : { error: false, text: `New code sent to ${email}` });
  };

  return (
    <View className="gap-lg">
      <View className="gap-xs">
        <Text variant="title-lg">Check your email</Text>
        <Text variant="body-sm" className="text-ink-2">
          Enter the code we sent to {email}. If the email only has a link, tap it, then sign in here.
        </Text>
      </View>
      <TextField
        label="Verification code"
        icon="mail"
        placeholder="123456"
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={10}
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
        onSubmitEditing={verify}
        autoFocus
      />
      {message && (
        <Text accessibilityRole="alert" variant="body-sm" className={message.error ? 'text-danger' : 'text-on-primary-soft'}>
          {message.text}
        </Text>
      )}
      <Button label="Verify and Sign In" trailingIcon="arrow_forward" loading={busy} onPress={verify} />
      <View className="flex-row items-center justify-between">
        <LinkButton label="Back" onPress={onBack} />
        <LinkButton label="Resend code" onPress={resend} />
      </View>
    </View>
  );
}

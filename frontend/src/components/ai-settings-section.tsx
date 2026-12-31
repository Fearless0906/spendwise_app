import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Badge, ListCard } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useToast } from '@/components/toast';
import { useAiConnection, useAiSettings, useSaveAiSettings } from '@/hooks/use-ai';
import { defaultAiSettings, describeAiEndpoint, parseAiBaseUrl, type AiSettings } from '@/lib/ai/config';
import { languageLabels, type AiLanguage } from '@/lib/ai/language';
import { cn } from '@/lib/cn';
import { useColors } from '@/providers/theme-provider';

function SettingRow({
  title,
  description,
  toggle,
}: {
  title: string;
  description: string;
  toggle: { checked: boolean; onChange: (next: boolean) => void };
}) {
  const colors = useColors();
  return (
    <View className="flex-row items-center justify-between gap-md px-lg py-md">
      <View className="min-w-0 flex-1">
        <Text variant="title-md">{title}</Text>
        <Text variant="body-sm" className="text-ink-2">
          {description}
        </Text>
      </View>
      <Switch
        value={toggle.checked}
        onValueChange={toggle.onChange}
        accessibilityLabel={title}
        trackColor={{ false: colors.line, true: colors.primary }}
        thumbColor="#FFFFFF"
        {...{ activeThumbColor: '#FFFFFF' }}
      />
    </View>
  );
}

export function AiSettingsSection() {
  const toast = useToast();
  const stored = useAiSettings();
  const save = useSaveAiSettings();
  const [edited, setEdited] = useState<AiSettings | null>(null);
  const draft = edited ?? stored.data ?? defaultAiSettings();
  const setDraft = (next: AiSettings | ((current: AiSettings) => AiSettings)) => {
    setEdited(typeof next === 'function' ? next(draft) : next);
  };
  const connection = useAiConnection(stored.data);

  const persist = (next: AiSettings, message?: string) => {
    const parsedUrl = parseAiBaseUrl(next.baseUrl);
    if (!parsedUrl.ok) return toast.show(parsedUrl.message);
    save.mutate(next, {
      onSuccess: () => message && toast.show(message),
      onError: (error) => toast.show(error.message),
    });
  };

  const statusLabel = !draft.enabled
    ? 'Off'
    : connection.checking
      ? 'Checking…'
      : connection.status?.ok
        ? 'Connected'
        : connection.status
          ? 'Offline'
          : 'Unknown';
  const statusTone = connection.status?.ok && draft.enabled ? 'soft' : 'warning';

  return (
    <View className="gap-sm">
      <Text variant="label-md" className="px-xs uppercase tracking-wider text-ink-2">
        SpendWise AI
      </Text>
      <ListCard>
        <SettingRow
          title="Enable SpendWise AI"
          description="Use the local model on this phone. No paid AI APIs."
          toggle={{
            checked: draft.enabled,
            onChange: (enabled) => {
              const next = { ...draft, enabled };
              setDraft(next);
              persist(next, enabled ? 'SpendWise AI is on' : 'SpendWise AI is off');
            },
          }}
        />
        <View className="gap-md px-lg py-md">
          <View className="flex-row items-center justify-between">
            <Text variant="title-md">Provider</Text>
            <Badge label="Local llama.cpp" tone="soft" />
          </View>
          <Text variant="body-sm" className="text-ink-2">
            AI_PROVIDER is local. The layer can add another provider later without changing finance queries.
          </Text>
          <TextField
            label="Server URL"
            value={draft.baseUrl}
            onChangeText={(baseUrl) => setDraft((current) => ({ ...current, baseUrl }))}
            autoCapitalize="none"
            autoCorrect={false}
            helper={describeAiEndpoint(draft.baseUrl)}
          />
          <TextField
            label="Model name"
            value={draft.model}
            onChangeText={(model) => setDraft((current) => ({ ...current, model }))}
            autoCapitalize="none"
            autoCorrect={false}
            helper="QWEN_MODEL / LOCAL_AI_MODEL sent to /v1/chat/completions"
          />
          <TextField
            label="Timeout (ms)"
            value={String(draft.timeoutMs)}
            onChangeText={(value) => setDraft((current) => ({ ...current, timeoutMs: Number(value) || current.timeoutMs }))}
            keyboardType="number-pad"
            helper="QWEN_TIMEOUT for local Qwen requests"
          />
          <View className="flex-row flex-wrap gap-sm">
            {(['en', 'fil', 'ceb'] as AiLanguage[]).map((language) => (
              <Pressable
                key={language}
                accessibilityRole="button"
                onPress={() => {
                  const next = { ...draft, language };
                  setDraft(next);
                  persist(next);
                }}
                className={cn(
                  'rounded-full border px-md py-sm',
                  draft.language === language ? 'border-primary/30 bg-primary-soft' : 'border-line bg-surface-2',
                )}
              >
                <Text variant="label-md" className={draft.language === language ? 'text-on-primary-soft' : 'text-ink-2'}>
                  {languageLabels[language]}
                </Text>
              </Pressable>
            ))}
          </View>
          <View className="flex-row items-center justify-between gap-md">
            <View className="min-w-0 flex-1 flex-row items-center gap-sm">
              <Icon name={connection.status?.ok ? 'check_circle' : 'cloud_off'} size={18} color={connection.status?.ok ? 'success' : 'ink-2'} />
              <View className="min-w-0 flex-1">
                <Text variant="label-md">Connection {statusLabel}</Text>
                <Text variant="body-sm" numberOfLines={2} className="text-ink-2">
                  {connection.status?.detail ?? 'Test the local server after saving the URL.'}
                </Text>
              </View>
            </View>
            <Badge label={statusLabel} tone={statusTone} />
          </View>
          <View className="flex-row gap-sm">
            <Button
              label="Save AI settings"
              variant="secondary"
              className="flex-1"
              loading={save.isPending}
              onPress={() => persist(draft, 'AI settings saved')}
            />
            <Button
              label="Test connection"
              className="flex-1"
              loading={connection.checking}
              onPress={async () => {
                persist(draft);
                const result = await connection.check();
                toast.show(result?.ok ? 'Connected to the local AI server' : (result?.detail ?? 'Could not connect'));
              }}
            />
          </View>
          <Text variant="body-sm" className="text-ink-2">
            On the same HONOR phone, keep http://127.0.0.1:8080 so Expo Go can reach Termux llama.cpp. A computer or
            Expo web cannot use the phone’s localhost — set this URL to an address that device can actually reach. SpendWise
            does not turn off Android cleartext blocking or iOS App Transport Security.
          </Text>
        </View>
      </ListCard>
    </View>
  );
}

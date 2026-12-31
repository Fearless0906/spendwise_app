import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';

import { TitleAppBar } from '@/components/app-bar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { LineChart, ProgressRing } from '@/components/ui/charts';
import { TextField } from '@/components/ui/fields';
import { Icon } from '@/components/ui/icon';
import { Badge, Card, Chip, ChipRow, EmptyState, ProgressBar } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { useAiConnection, useAiSettings, useAskSpendWise, useFinanceSnapshot, useSaveAiSettings } from '@/hooks/use-ai';
import { clearChatHistory, loadChatHistory, saveChatHistory } from '@/lib/ai/history';
import { suggestedQuestions, type AiLanguage } from '@/lib/ai/language';
import { isDuplicateRequest } from '@/lib/ai/log';
import { useAuth } from '@/providers/auth-provider';
import { formatMoney } from '@/lib/format';
import { useColors } from '@/providers/theme-provider';

type ChatItem = { id: string; role: 'user' | 'assistant'; content: string; offline?: boolean };

export default function SpendWiseAiScreen() {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const settingsQuery = useAiSettings();
  const settings = settingsQuery.data;
  const snapshotQuery = useFinanceSnapshot();
  const connection = useAiConnection(settings);
  const ask = useAskSpendWise();
  const saveSettings = useSaveAiSettings();
  const [draft, setDraft] = useState('');
  const [languageOverride, setLanguageOverride] = useState<AiLanguage | null>(null);
  const language = languageOverride ?? settings?.language ?? 'en';
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const lastSend = useRef({ text: '', at: 0 });
  const historyReady = useRef(false);

  const snapshot = snapshotQuery.data;
  const questions = suggestedQuestions[language];

  useEffect(() => {
    if (!userId) return;
    historyReady.current = false;
    loadChatHistory(userId).then((items) => {
      setMessages(items);
      historyReady.current = true;
    });
  }, [userId]);

  useEffect(() => {
    if (!userId || !historyReady.current) return;
    void saveChatHistory(userId, messages);
  }, [messages, userId]);

  const series = useMemo(() => {
    if (!snapshot) return [];
    const palette = [colors.primary, colors.secondary, colors.tertiary];
    return snapshot.monthlyBreakdown.map((entry, index) => ({
      label: entry.label,
      color: palette[index] ?? colors.primary,
      values: entry.values,
    }));
  }, [snapshot, colors]);

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || !settings || !snapshot) return;
    if (isDuplicateRequest({ pending: ask.isPending, text, lastText: lastSend.current.text, lastAt: lastSend.current.at })) {
      return;
    }
    lastSend.current = { text, at: Date.now() };
    const userItem: ChatItem = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages((current) => [...current, userItem]);
    setDraft('');
    const history = messages.map((item) => ({ role: item.role, content: item.content }));
    const result = await ask.mutateAsync({
      question: text,
      settings: { ...settings, language },
      snapshot,
      history,
    });
    setMessages((current) => [
      ...current,
      { id: `a-${Date.now()}`, role: 'assistant', content: result.reply, offline: result.offline },
    ]);
  };

  const header = (
    <TitleAppBar
      title="SpendWise AI"
      action={
        <Pressable accessibilityRole="button" accessibilityLabel="AI settings" onPress={() => router.navigate('/settings')}>
          <Icon name="tune" size={22} color="ink" />
        </Pressable>
      }
    />
  );

  if (settingsQuery.isLoading || snapshotQuery.isLoading) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (snapshotQuery.error || !snapshot) {
    return (
      <Screen header={header}>
        <ErrorState error={snapshotQuery.error ?? new Error('Could not load figures')} onRetry={() => snapshotQuery.refetch()} />
      </Screen>
    );
  }

  const currency = snapshot.currency;
  const statusText = !settings?.enabled
    ? 'AI is off'
    : connection.checking
      ? 'Checking local server…'
      : connection.status?.ok
        ? 'Local model connected'
        : 'Local model offline';

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <Screen
        header={header}
        scrollToEndKey={messages.length + (ask.isPending ? 1 : 0)}
        footer={
          <View className="border-t border-line bg-background px-page-margin py-md">
            <View className="flex-row items-end gap-sm">
              <View className="flex-1">
                <TextField
                  label="Ask SpendWise AI"
                  placeholder="How much did I spend this month?"
                  value={draft}
                  onChangeText={setDraft}
                  onSubmitEditing={() => send(draft)}
                />
              </View>
              <Button label="Send" onPress={() => send(draft)} disabled={!draft.trim() || ask.isPending} />
            </View>
            {messages.length > 0 && (
              <Button
                label="Clear conversation"
                variant="secondary"
                size="sm"
                className="mt-sm"
                onPress={() => {
                  setMessages([]);
                  if (userId) void clearChatHistory(userId);
                }}
              />
            )}
          </View>
        }
      >
        <View className="gap-xs">
          <Text variant="body-md" className="text-ink-2">
            Your Personal Financial Assistant
          </Text>
          <View className="flex-row flex-wrap items-center gap-sm">
            <Badge
              label={statusText}
              tone={connection.status?.ok && settings?.enabled ? 'soft' : 'warning'}
            />
            <Badge label={snapshot.source === 'edge' ? 'Figures from server' : 'Figures from your ledger'} />
          </View>
        </View>

        <ChipRow>
          {(['en', 'fil', 'ceb'] as AiLanguage[]).map((code) => (
            <Chip
              key={code}
              label={code === 'en' ? 'English' : code === 'fil' ? 'Filipino' : 'Cebuano'}
              selected={language === code}
              onPress={() => {
                setLanguageOverride(code);
                if (settings) saveSettings.mutate({ ...settings, language: code });
              }}
            />
          ))}
        </ChipRow>

        <View accessibilityLabel="Suggested questions">
          <ChipRow>
            {questions.map((question) => (
              <Chip key={question} label={question} selected={false} onPress={() => send(question)} />
            ))}
          </ChipRow>
        </View>

        <ChipRow>
          {(['daily', 'weekly', 'monthly'] as const).map((key) => (
            <Chip
              key={key}
              label={key === 'daily' ? 'Daily' : key === 'weekly' ? 'Weekly' : 'Monthly'}
              selected={period === key}
              onPress={() => setPeriod(key)}
            />
          ))}
        </ChipRow>

        <View className="flex-row gap-md">
          <Card className="flex-1 gap-sm p-md">
            <Text variant="label-sm" className="text-ink-2">
              {period === 'daily' ? 'Today' : period === 'weekly' ? 'This week' : 'This month'}
            </Text>
            <Text variant="title-lg" numeric>
              {formatMoney(snapshot[period].spent, currency)}
            </Text>
            <Text variant="body-sm" className="text-ink-2">
              {formatMoney(snapshot[period].remaining, currency)} of period budget left
            </Text>
          </Card>
          <Card className="items-center justify-center p-md">
            <ProgressRing value={snapshot.budget.usedRatio} label="budget" size={96} />
          </Card>
        </View>

        {(snapshot.budget.warning80 || snapshot.budget.exceeded100) && snapshot.budget.alertsEnabled && (
          <Card className="gap-xs p-lg">
            <Text variant="title-md">{snapshot.budget.exceeded100 ? 'Budget exceeded' : 'Budget warning'}</Text>
            <Text variant="body-sm" className="text-ink-2">
              Existing 80% / 100% alerts still apply. You have {formatMoney(snapshot.budget.remaining, currency)} left this
              month.
            </Text>
          </Card>
        )}

        {snapshot.unusual.length > 0 && (
          <Card className="gap-sm p-lg">
            <Text variant="title-md">Unusual spending</Text>
            {snapshot.unusual.map((item) => (
              <Text key={item.transactionId} variant="body-sm" className="text-ink-2">
                {item.reason}
              </Text>
            ))}
          </Card>
        )}

        <Card className="gap-sm p-lg">
          <Text variant="title-lg">Monthly report</Text>
          <Text variant="body-sm" className="text-ink-2">
            Income {formatMoney(snapshot.monthly.income, currency)} · expenses {formatMoney(snapshot.monthly.spent, currency)} ·
            remaining balance {formatMoney(snapshot.monthly.net, currency)}
          </Text>
          {snapshot.monthly.categories[0] && (
            <Text variant="body-sm" className="text-ink-2">
              Highest category: {snapshot.monthly.categories[0].name}
            </Text>
          )}
        </Card>

        <Card className="gap-md p-lg">
          <Text variant="title-lg">Monthly breakdown</Text>
          {series.length === 0 ? (
            <EmptyState icon="show_chart" title="No spending yet" body="Add expenses to see this month’s categories." />
          ) : (
            <>
              <LineChart series={series} xLabels={snapshot.monthLabels} />
              {snapshot.monthly.categories.slice(0, 3).map((entry) => (
                <View key={entry.name} className="gap-xs">
                  <View className="flex-row justify-between">
                    <Text variant="body-sm">{entry.name}</Text>
                    <Text variant="label-md" numeric>
                      {formatMoney(entry.total, currency)}
                    </Text>
                  </View>
                  <ProgressBar value={entry.share} />
                </View>
              ))}
            </>
          )}
        </Card>

        <View className="gap-md">
          {messages.length === 0 ? (
            <Card>
              <EmptyState
                icon="info"
                title="Ask about your money"
                body="SpendWise AI explains the figures above. It never invents totals or changes your records."
              />
            </Card>
          ) : (
            messages.map((item) => (
              <View
                key={item.id}
                className={`max-w-[90%] rounded-lg px-lg py-md ${
                  item.role === 'user' ? 'self-end bg-primary' : 'self-start border border-line bg-surface'
                }`}
              >
                <Text variant="body-md" className={item.role === 'user' ? 'text-on-primary' : 'text-ink'}>
                  {item.content}
                </Text>
                {item.offline && (
                  <Text variant="label-sm" className="pt-xs text-ink-2">
                    Shown from trusted figures while the model is offline
                  </Text>
                )}
              </View>
            ))
          )}
          {ask.isPending && (
            <View className="flex-row items-center gap-sm self-start rounded-lg border border-line bg-surface px-lg py-md">
              <ActivityIndicator color={colors.primary} />
              <Text variant="body-sm" className="text-ink-2">
                SpendWise AI is typing…
              </Text>
            </View>
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

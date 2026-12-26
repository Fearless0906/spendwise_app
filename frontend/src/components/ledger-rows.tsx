import { Pressable, View } from 'react-native';

import { formatMoney, formatShortDate } from '@/lib/format';
import type { Category, Transaction, Wallet } from '@/lib/schemas';

import { Badge, EmojiAvatar } from './ui/primitives';
import { Text } from './ui/text';

export function transactionStatusBadge(tx: Transaction) {
  if (tx.kind === 'income') return { label: 'Received', tone: 'soft' as const };
  if (tx.status === 'recurring') return { label: 'Recurring', tone: 'neutral' as const };
  if (tx.status === 'pending') return { label: 'Pending', tone: 'warning' as const };
  return { label: 'Completed', tone: 'neutral' as const };
}

export function TransactionRow({
  tx,
  category,
  wallet,
  currency,
  onPress,
}: {
  tx: Transaction;
  category?: Category;
  wallet?: Wallet;
  currency: string;
  onPress: () => void;
}) {
  const badge = transactionStatusBadge(tx);
  const income = tx.kind === 'income';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tx.merchant}, ${formatMoney(income ? tx.amount : -tx.amount, currency, { signed: income })}`}
      onPress={onPress}
      className="flex-row items-center justify-between gap-md p-md active:bg-surface-2/60"
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-md">
        <EmojiAvatar emoji={category?.emoji ?? '🏷️'} soft={income} />
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-sm">
            <Text variant="title-md" numberOfLines={1} className="shrink">
              {tx.merchant}
            </Text>
            {tx.status !== 'completed' && <Badge label={badge.label} tone={badge.tone} />}
          </View>
          <Text variant="body-sm" numeric numberOfLines={1} className="text-ink-2">
            {[category?.name ?? 'Uncategorized', formatShortDate(tx.occurred_at), wallet?.name].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <Text variant="title-md" numeric className={income ? 'text-on-primary-soft' : 'text-ink'}>
        {income ? formatMoney(tx.amount, currency, { signed: true }) : formatMoney(-tx.amount, currency)}
      </Text>
    </Pressable>
  );
}

export function walletBadgeTone(label: string) {
  const normalized = label.toLowerCase();
  if (normalized.includes('due') || normalized.includes('over')) return 'warning' as const;
  if (normalized.includes('lock') || normalized.includes('paused')) return 'neutral' as const;
  return 'soft' as const;
}

export function WalletRow({ wallet, currency, trailing }: { wallet: Wallet; currency: string; trailing?: React.ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-md p-md">
      <View className="min-w-0 flex-1 flex-row items-center gap-md">
        <EmojiAvatar emoji={wallet.emoji} />
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-sm">
            <Text variant="title-md" numberOfLines={1} className="shrink">
              {wallet.name}
            </Text>
            {wallet.status_label ? <Badge label={wallet.status_label} tone={walletBadgeTone(wallet.status_label)} /> : null}
          </View>
          <Text variant="body-sm" numberOfLines={1} className="text-ink-2">
            {wallet.description || wallet.kind}
          </Text>
        </View>
      </View>
      {trailing ?? (
        <Text variant="title-md" numeric>
          {formatMoney(wallet.balance, currency)}
        </Text>
      )}
    </View>
  );
}

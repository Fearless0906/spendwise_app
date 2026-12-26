import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';

import { BackAppBar } from '@/components/app-bar';
import { transactionStatusBadge } from '@/components/ledger-rows';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState } from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useLedger } from '@/hooks/use-ledger';
import { currencySymbol, formatDateTime, formatMoney, formatShortDate } from '@/lib/format';
import { useDeleteTransaction, useReceiptUrl, useSplitTransaction, useTransaction } from '@/lib/queries';

function Property({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-md px-lg py-md">
      <Text variant="body-sm" className="text-ink-2">
        {label}
      </Text>
      <View className="shrink items-end">{children}</View>
    </View>
  );
}

export default function TransactionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const ledger = useLedger();
  const transaction = useTransaction(id);
  const receipt = useReceiptUrl(transaction.data?.receipt_path);
  const deleteTransaction = useDeleteTransaction();
  const splitTransaction = useSplitTransaction();
  const [confirm, setConfirm] = useState<'delete' | 'split' | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.navigate('/history'));
  const header = <BackAppBar title="Transaction Details" onBack={back} />;

  if (transaction.isPending || ledger.isLoading) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (transaction.error || !transaction.data) {
    return (
      <Screen header={header}>
        {transaction.error ? (
          <ErrorState error={transaction.error} onRetry={transaction.refetch} />
        ) : (
          <EmptyState icon="receipt_long" title="Transaction not found" body="It may have been deleted." />
        )}
      </Screen>
    );
  }

  const tx = transaction.data;
  const { currency } = ledger;
  const category = tx.category_id ? ledger.lookups.category.get(tx.category_id) : undefined;
  const wallet = ledger.lookups.wallet.get(tx.wallet_id);
  const income = tx.kind === 'income';
  const status = transactionStatusBadge(tx);

  const runConfirm = async () => {
    try {
      if (confirm === 'delete') {
        await deleteTransaction.mutateAsync(tx.id);
        setConfirm(null);
        toast.show(`Deleted ${tx.merchant}`);
        back();
      } else if (confirm === 'split') {
        await splitTransaction.mutateAsync({ id: tx.id, parts: 2 });
        setConfirm(null);
        toast.show('Split into 2 equal expenses');
      }
    } catch (error) {
      setConfirm(null);
      toast.show(error instanceof Error ? error.message : 'Something went wrong');
    }
  };

  return (
    <Screen header={header}>
      <View className="gap-lg rounded-xl border border-line bg-surface p-xl">
        <View className="flex-row items-start justify-between gap-md">
          <View className="min-w-0 flex-1 gap-xs">
            <View className="self-start rounded-full bg-primary-soft px-md py-xs">
              <Text variant="label-md" className="text-on-primary-soft">
                {category?.name ?? 'Uncategorized'}
              </Text>
            </View>
            <Text variant="headline-lg">{tx.merchant}</Text>
          </View>
          <Text variant="headline-md" numeric className={income ? 'text-on-primary-soft' : 'text-ink'}>
            {income ? formatMoney(tx.amount, currency, { signed: true }) : formatMoney(-tx.amount, currency)}
          </Text>
        </View>

        <View className="flex-row rounded-lg border border-line bg-surface-2 p-md">
          <View className="flex-1">
            <Text variant="label-sm" className="text-ink-2">
              Currency
            </Text>
            <Text variant="title-md">
              {currency} ({currencySymbol(currency)})
            </Text>
          </View>
          <View className="flex-1 border-l border-line pl-sm">
            <Text variant="label-sm" className="text-ink-2">
              Wallet
            </Text>
            <Text variant="title-md" numberOfLines={1}>
              {wallet?.name ?? '—'}
            </Text>
          </View>
          <View className="flex-1 border-l border-line pl-sm">
            <Text variant="label-sm" className="text-ink-2">
              Date
            </Text>
            <Text variant="title-md" numeric>
              {formatShortDate(tx.occurred_at)}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-md">
          {!income && (
            <Button
              label="Split Expense"
              icon="call_split"
              className="flex-1"
              disabled={tx.amount < 0.02}
              onPress={() => setConfirm('split')}
            />
          )}
          <Button
            label="Delete"
            icon="delete"
            variant="danger"
            className={income ? 'flex-1' : undefined}
            onPress={() => setConfirm('delete')}
          />
        </View>
      </View>

      <View className="gap-md">
        <Text variant="title-lg">Transaction Information</Text>
        <Card>
          {[
            <Property key="amount" label="Amount">
              <Text variant="title-md" numeric>
                {formatMoney(tx.amount, currency)}
              </Text>
            </Property>,
            <Property key="category" label="Category">
              <Text variant="label-md">{category?.name ?? 'Uncategorized'}</Text>
            </Property>,
            <Property key="wallet" label="Wallet">
              <Text variant="label-md">{wallet?.name ?? '—'}</Text>
            </Property>,
            <Property key="date" label="Date & Time">
              <Text variant="body-sm" numeric>
                {formatDateTime(tx.occurred_at)}
              </Text>
            </Property>,
            <Property key="merchant" label="Merchant">
              <Text variant="body-sm">{tx.merchant}</Text>
            </Property>,
            <Property key="payment" label="Payment Method">
              <Text variant="body-sm" numeric>
                {tx.payment_method ?? wallet?.description ?? '—'}
              </Text>
            </Property>,
            <Property key="status" label="Status">
              <Badge label={status.label} tone={status.tone === 'neutral' ? 'soft' : status.tone} />
            </Property>,
            <Property key="reference" label="Reference ID">
              <Text variant="body-sm" numeric className="text-ink-2" selectable>
                {tx.reference_id}
              </Text>
            </Property>,
            tx.receipt_path ? (
              <Property key="receipt" label="Receipt">
                <Pressable
                  accessibilityRole="link"
                  disabled={!receipt.data}
                  onPress={() => receipt.data && Linking.openURL(receipt.data)}
                >
                  {receipt.data ? (
                    <Image
                      source={{ uri: receipt.data }}
                      accessibilityLabel="Receipt"
                      className="h-16 w-16 rounded-md border border-line"
                    />
                  ) : (
                    <Text variant="body-sm" className="text-ink-2">
                      Loading…
                    </Text>
                  )}
                </Pressable>
              </Property>
            ) : null,
          ]
            .filter(Boolean)
            .map((row, index) => (
              <View key={index} className={index > 0 ? 'border-t border-line' : undefined}>
                {row}
              </View>
            ))}
        </Card>
      </View>

      <ConfirmDialog
        visible={confirm !== null}
        title={confirm === 'delete' ? 'Delete transaction?' : 'Split expense?'}
        message={
          confirm === 'delete'
            ? `${tx.merchant} (${formatMoney(tx.amount, currency)}) will be removed and your balances updated.`
            : `${formatMoney(tx.amount, currency)} will be split into two equal transactions of ${formatMoney(
                Math.round((tx.amount / 2) * 100) / 100,
                currency,
              )}.`
        }
        confirmLabel={confirm === 'delete' ? 'Delete' : 'Split in 2'}
        destructive={confirm === 'delete'}
        loading={deleteTransaction.isPending || splitTransaction.isPending}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </Screen>
  );
}

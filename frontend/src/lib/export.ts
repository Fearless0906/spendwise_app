import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { withoutAppLock } from './app-lock-pause';
import type { Category, Transaction, Wallet } from './schemas';

type Lookups = { categories: Category[]; wallets: Wallet[] };

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function rows(transactions: Transaction[], { categories, wallets }: Lookups) {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const walletName = new Map(wallets.map((w) => [w.id, w.name]));
  return transactions.map((tx) => ({
    date: tx.occurred_at,
    merchant: tx.merchant,
    category: (tx.category_id && categoryName.get(tx.category_id)) || 'Uncategorized',
    wallet: walletName.get(tx.wallet_id) ?? '',
    type: tx.kind,
    amount: tx.kind === 'expense' ? -tx.amount : tx.amount,
    status: tx.status,
    reference: tx.reference_id,
  }));
}

export function toCsv(transactions: Transaction[], lookups: Lookups) {
  const data = rows(transactions, lookups);
  const header = ['date', 'merchant', 'category', 'wallet', 'type', 'amount', 'status', 'reference'];
  const lines = data.map((row) => header.map((key) => csvCell(row[key as keyof typeof row])).join(','));
  return [header.join(','), ...lines].join('\n');
}

export function toJson(transactions: Transaction[], lookups: Lookups) {
  return JSON.stringify(rows(transactions, lookups), null, 2);
}

/** Downloads on web; writes to cache and opens the share sheet on native. */
export async function shareExport(filename: string, contents: string, format: 'csv' | 'json') {
  const mimeType = format === 'csv' ? 'text/csv' : 'application/json';
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(contents);
  if (await Sharing.isAvailableAsync()) {
    await withoutAppLock(() => Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename }));
  }
}

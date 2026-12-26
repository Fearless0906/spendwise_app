import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { z } from 'zod';

import {
  categorySchema,
  exportTemplateSchema,
  notificationSchema,
  profileSchema,
  transactionSchema,
  transferSchema,
  walletSchema,
  type Profile,
  type TransactionFormValues,
  type TransferFormValues,
  type WalletFormValues,
} from './schemas';
import { supabase } from './supabase';

const TRANSACTION_HISTORY_DAYS = 400;

function unwrap<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null || result.data === undefined) throw new Error('No data returned');
  return result.data;
}

async function requireUserId() {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('You are signed out');
  return userId;
}

export async function fetchProfile() {
  const userId = await requireUserId();
  const row = unwrap(await supabase.from('profiles').select('*').eq('id', userId).single());
  return profileSchema.parse(row);
}

export async function updateProfile(patch: Partial<Omit<Profile, 'id'>>) {
  const userId = await requireUserId();
  const row = unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select('*').single());
  return profileSchema.parse(row);
}

export async function fetchWallets() {
  const rows = unwrap(await supabase.from('wallet_balances').select('*').order('created_at'));
  return z.array(walletSchema).parse(rows);
}

export async function createWallet(values: WalletFormValues) {
  const row = unwrap(
    await supabase
      .from('wallets')
      .insert({
        name: values.name,
        kind: values.kind,
        emoji: values.emoji,
        description: values.description,
        opening_balance: values.openingBalance,
      })
      .select('id')
      .single(),
  );
  return row.id;
}

export async function deleteWallet(id: string) {
  const { error } = await supabase.from('wallets').delete().eq('id', id);
  if (error?.code === '23503') {
    throw new Error('This wallet has transfers. Delete them from Recent Transfers first.');
  }
  if (error) throw new Error(error.message);
}

export async function fetchTransfers() {
  const since = new Date(Date.now() - TRANSACTION_HISTORY_DAYS * 86_400_000).toISOString();
  const rows = unwrap(
    await supabase
      .from('transfers')
      .select('*')
      .gte('occurred_at', since)
      .order('occurred_at', { ascending: false })
      .limit(500),
  );
  return z.array(transferSchema).parse(rows);
}

export async function createTransfer(values: TransferFormValues) {
  const row = unwrap(
    await supabase
      .from('transfers')
      .insert({
        from_wallet_id: values.fromWalletId,
        to_wallet_id: values.toWalletId,
        amount: values.amount,
        note: values.note || null,
      })
      .select('*')
      .single(),
  );
  return transferSchema.parse(row);
}

export async function deleteTransfer(id: string) {
  unwrap(await supabase.from('transfers').delete().eq('id', id).select('id'));
}

export async function fetchNotifications() {
  const rows = unwrap(
    await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
  );
  return z.array(notificationSchema).parse(rows);
}

export async function markNotificationsRead(ids: string[]) {
  if (ids.length === 0) return;
  unwrap(
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', ids)
      .is('read_at', null)
      .select('id'),
  );
}

export async function deleteNotification(id: string) {
  unwrap(await supabase.from('notifications').delete().eq('id', id).select('id'));
}

export async function fetchPasskeys() {
  const { data, error } = await supabase.auth.passkey.list();
  if (error) throw new Error(error.message);
  return data;
}

export async function deletePasskey(passkeyId: string) {
  const { error } = await supabase.auth.passkey.delete({ passkeyId });
  if (error) throw new Error(error.message);
}

export async function fetchCategories() {
  const rows = unwrap(await supabase.from('categories').select('*').order('created_at'));
  return z.array(categorySchema).parse(rows);
}

export async function fetchTransactions() {
  const since = new Date(Date.now() - TRANSACTION_HISTORY_DAYS * 86_400_000).toISOString();
  const rows = unwrap(
    await supabase
      .from('transactions')
      .select('*')
      .gte('occurred_at', since)
      .order('occurred_at', { ascending: false })
      .limit(2000),
  );
  return z.array(transactionSchema).parse(rows);
}

export async function fetchTransaction(id: string) {
  const { data, error } = await supabase.from('transactions').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? transactionSchema.parse(data) : null;
}

export type NewTransaction = TransactionFormValues & {
  kind: 'expense' | 'income';
  receipt?: { uri: string; mimeType: string; fileName: string } | null;
};

async function uploadReceipt(receipt: NonNullable<NewTransaction['receipt']>) {
  const userId = await requireUserId();
  const extension = receipt.fileName.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  // On phones, `fetch` on a local file can return a few junk bytes instead of the image,
  // so read it with the file system there. Web only has `fetch`.
  const body =
    Platform.OS === 'web' ? await (await fetch(receipt.uri)).arrayBuffer() : await new File(receipt.uri).arrayBuffer();
  // No real photo is this small; refuse rather than save a blank image.
  if (body.byteLength < 100) throw new Error('Could not read that image. Please try another one.');
  const { error } = await supabase.storage
    .from('receipts')
    .upload(path, body, { contentType: receipt.mimeType, upsert: false });
  if (error) throw new Error(`Image upload failed: ${error.message}`);
  return path;
}

export async function createTransaction(values: NewTransaction) {
  const receiptPath = values.receipt ? await uploadReceipt(values.receipt) : null;
  const row = unwrap(
    await supabase
      .from('transactions')
      .insert({
        amount: values.amount,
        wallet_id: values.walletId,
        category_id: values.categoryId,
        merchant: values.merchant,
        kind: values.kind,
        receipt_path: receiptPath,
      })
      .select('*')
      .single(),
  );
  return transactionSchema.parse(row);
}

export async function deleteTransaction(id: string) {
  const row = unwrap(await supabase.from('transactions').delete().eq('id', id).select('receipt_path').single());
  if (row.receipt_path) {
    await supabase.storage.from('receipts').remove([row.receipt_path]);
  }
}

export async function splitTransaction(id: string, parts = 2) {
  const rows = unwrap(await supabase.rpc('split_transaction', { p_transaction_id: id, p_parts: parts }));
  return z.array(transactionSchema).parse(rows);
}

export async function receiptUrl(path: string) {
  const result = unwrap(await supabase.storage.from('receipts').createSignedUrl(path, 60 * 10));
  return result.signedUrl;
}

export async function fetchExportTemplates() {
  const rows = unwrap(await supabase.from('export_templates').select('*').order('created_at'));
  return z.array(exportTemplateSchema).parse(rows);
}

export async function setExportTemplateEnabled(id: string, enabled: boolean) {
  unwrap(await supabase.from('export_templates').update({ enabled }).eq('id', id).select('id'));
}

export async function createExportTemplate(name: string) {
  unwrap(await supabase.from('export_templates').insert({ name, icon: 'table-chart', enabled: true }).select('id'));
}

/**
 * Saves a new profile photo, or removes it when `photo` is null. Photos share the private
 * `receipts` bucket (images only, each user limited to their own folder); `avatar_url` holds the path.
 */
export async function setAvatar(photo: NonNullable<NewTransaction['receipt']> | null) {
  const previous = (await fetchProfile()).avatar_url;
  const path = photo ? await uploadReceipt(photo) : null;
  const profile = await updateProfile({ avatar_url: path });
  if (previous) await supabase.storage.from('receipts').remove([previous]);
  return profile;
}

import { z } from 'zod';

// ---------------------------------------------------------------------------
// API row schemas: every Supabase response is parsed before it reaches the UI.
// ---------------------------------------------------------------------------
const money = z.coerce.number();

export const walletKindSchema = z.enum(['checking', 'savings', 'credit', 'investment', 'cash', 'other']);
export const transactionKindSchema = z.enum(['expense', 'income']);
export const transactionStatusSchema = z.enum(['completed', 'pending', 'recurring']);
export const categoryColorSchema = z.enum(['primary', 'secondary', 'tertiary', 'neutral']);
export const exportFormatSchema = z.enum(['csv', 'json']);

export const profileSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string(),
  avatar_url: z.string().nullable(),
  currency: z.string().length(3),
  monthly_budget: money,
  balance_goal: money,
  default_wallet_id: z.string().uuid().nullable(),
  budget_alert: z.boolean(),
  biometric_lock: z.boolean(),
  export_format: exportFormatSchema,
  onboarded: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;

export const walletSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  kind: walletKindSchema,
  emoji: z.string(),
  description: z.string(),
  status_label: z.string(),
  opening_balance: money,
  balance: money,
  created_at: z.string(),
});
export type Wallet = z.infer<typeof walletSchema>;

export const categorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  emoji: z.string(),
  color: categoryColorSchema,
  is_income: z.boolean(),
});
export type Category = z.infer<typeof categorySchema>;

export const transactionSchema = z.object({
  id: z.string().uuid(),
  wallet_id: z.string().uuid(),
  category_id: z.string().uuid().nullable(),
  kind: transactionKindSchema,
  amount: money,
  merchant: z.string(),
  note: z.string().nullable(),
  occurred_at: z.string(),
  status: transactionStatusSchema,
  payment_method: z.string().nullable(),
  receipt_path: z.string().nullable(),
  reference_id: z.string(),
  created_at: z.string(),
});
export type Transaction = z.infer<typeof transactionSchema>;

export const exportTemplateSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  icon: z.string(),
  enabled: z.boolean(),
});
export type ExportTemplate = z.infer<typeof exportTemplateSchema>;

export const transferSchema = z.object({
  id: z.string().uuid(),
  from_wallet_id: z.string().uuid(),
  to_wallet_id: z.string().uuid(),
  amount: money,
  note: z.string().nullable(),
  occurred_at: z.string(),
  created_at: z.string(),
});
export type Transfer = z.infer<typeof transferSchema>;

export const notificationKindSchema = z.enum(['budget_warning', 'budget_exceeded', 'transfer', 'welcome']);
export const notificationSchema = z.object({
  id: z.string().uuid(),
  kind: notificationKindSchema,
  title: z.string(),
  body: z.string(),
  transaction_id: z.string().uuid().nullable(),
  transfer_id: z.string().uuid().nullable(),
  read_at: z.string().nullable(),
  created_at: z.string(),
});
export type AppNotification = z.infer<typeof notificationSchema>;

// ---------------------------------------------------------------------------
// Form schemas
// ---------------------------------------------------------------------------
export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
export type SignInValues = z.infer<typeof signInSchema>;

export const signUpSchema = signInSchema.extend({
  fullName: z.string().trim().min(1, 'Tell us your name').max(80),
});
export type SignUpValues = z.infer<typeof signUpSchema>;

/** Text input → positive amount with at most two decimals. */
export const amountInputSchema = z
  .string()
  .trim()
  .min(1, 'Enter an amount')
  .regex(/^\d+(\.\d{1,2})?$/, 'Use a number like 45.00')
  .transform(Number)
  .pipe(z.number().positive('Amount must be greater than 0').max(9_999_999_999, 'Amount is too large'));

export const transactionFormSchema = z.object({
  amount: amountInputSchema,
  walletId: z.string().uuid('Choose a wallet'),
  categoryId: z.string().uuid('Choose a category'),
  merchant: z.string().trim().min(1, 'Add a merchant or payee').max(80),
});
export type TransactionFormInput = z.input<typeof transactionFormSchema>;
export type TransactionFormValues = z.output<typeof transactionFormSchema>;

export const walletFormSchema = z.object({
  name: z.string().trim().min(1, 'Name your wallet').max(60),
  kind: walletKindSchema,
  emoji: z.string().trim().min(1).max(8),
  description: z.string().trim().max(120),
  openingBalance: z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d{1,2})?$/, 'Use a number like 250.00')
    .transform(Number),
});
export type WalletFormInput = z.input<typeof walletFormSchema>;
export type WalletFormValues = z.output<typeof walletFormSchema>;

export const budgetFormSchema = z.object({
  monthlyBudget: amountInputSchema,
});
export type BudgetFormInput = z.input<typeof budgetFormSchema>;
export type BudgetFormValues = z.output<typeof budgetFormSchema>;

export const transferFormSchema = z
  .object({
    amount: amountInputSchema,
    fromWalletId: z.string().uuid('Choose the wallet to move money from'),
    toWalletId: z.string().uuid('Choose the wallet to move money to'),
    note: z.string().trim().max(200),
  })
  .refine((values) => values.fromWalletId !== values.toWalletId, {
    path: ['toWalletId'],
    message: 'Pick a different wallet',
  });
export type TransferFormInput = z.input<typeof transferFormSchema>;
export type TransferFormValues = z.output<typeof transferFormSchema>;

export const templateFormSchema = z.object({
  name: z.string().trim().min(1, 'Name the template').max(60),
});
export type TemplateFormValues = z.infer<typeof templateFormSchema>;

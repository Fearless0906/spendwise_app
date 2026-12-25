-- SpendWise core schema: profiles, wallets, categories, transactions, export templates,
-- receipt storage. Every user-owned row carries user_id and is protected by RLS so a
-- signed-in user can only read and write their own data.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.wallet_kind as enum ('checking', 'savings', 'credit', 'investment', 'cash', 'other');
create type public.transaction_kind as enum ('expense', 'income');
create type public.transaction_status as enum ('completed', 'pending', 'recurring');
create type public.category_color as enum ('primary', 'secondary', 'tertiary', 'neutral');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  avatar_url text,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  monthly_budget numeric(12, 2) not null default 3000 check (monthly_budget >= 0),
  balance_goal numeric(12, 2) not null default 5000 check (balance_goal >= 0),
  default_wallet_id uuid,
  budget_alert boolean not null default true,
  biometric_lock boolean not null default false,
  export_format text not null default 'csv' check (export_format in ('csv', 'json')),
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind public.wallet_kind not null default 'checking',
  emoji text not null default '💳' check (char_length(emoji) <= 8),
  description text not null default '' check (char_length(description) <= 120),
  status_label text not null default 'Active' check (char_length(status_label) <= 20),
  opening_balance numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index wallets_user_id_idx on public.wallets (user_id);

alter table public.profiles
  add constraint profiles_default_wallet_fk
  foreign key (default_wallet_id, id) references public.wallets (id, user_id)
  on delete set null (default_wallet_id);
create index profiles_default_wallet_idx on public.profiles (default_wallet_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '🏷️' check (char_length(emoji) <= 8),
  color public.category_color not null default 'neutral',
  is_income boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  wallet_id uuid not null,
  category_id uuid,
  kind public.transaction_kind not null default 'expense',
  amount numeric(12, 2) not null check (amount > 0),
  merchant text not null check (char_length(merchant) between 1 and 80),
  note text check (char_length(note) <= 500),
  occurred_at timestamptz not null default now(),
  status public.transaction_status not null default 'completed',
  payment_method text check (char_length(payment_method) <= 60),
  receipt_path text,
  reference_id text not null default (
    'TXN-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0')
  ),
  created_at timestamptz not null default now(),
  -- Composite FKs guarantee a transaction can only point at the owner's own wallet/category.
  foreign key (wallet_id, user_id) references public.wallets (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id)
);
create index transactions_user_occurred_idx on public.transactions (user_id, occurred_at desc);
create index transactions_wallet_idx on public.transactions (wallet_id);
create index transactions_category_idx on public.transactions (category_id);

create table public.export_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  icon text not null default 'table-chart' check (char_length(icon) <= 40),
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
create index export_templates_user_idx on public.export_templates (user_id);

-- Wallet balance = opening balance + income - expenses. security_invoker makes the
-- view run with the caller's privileges, so the underlying RLS policies still apply.
create view public.wallet_balances
with (security_invoker = true) as
select
  w.*,
  w.opening_balance + coalesce(sum(case when t.kind = 'income' then t.amount else -t.amount end), 0)
    as balance
from public.wallets w
left join public.transactions t on t.wallet_id = w.id
group by w.id;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.export_templates enable row level security;

create policy "profiles: select own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "wallets: select own" on public.wallets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "wallets: insert own" on public.wallets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "wallets: update own" on public.wallets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "wallets: delete own" on public.wallets
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "categories: select own" on public.categories
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "categories: insert own" on public.categories
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "categories: update own" on public.categories
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "categories: delete own" on public.categories
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "transactions: select own" on public.transactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "transactions: insert own" on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "transactions: update own" on public.transactions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "transactions: delete own" on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "export_templates: select own" on public.export_templates
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "export_templates: insert own" on public.export_templates
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "export_templates: update own" on public.export_templates
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "export_templates: delete own" on public.export_templates
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Only signed-in users touch app data; anon gets nothing.
revoke all on public.profiles, public.wallets, public.categories, public.transactions,
  public.export_templates, public.wallet_balances from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.wallets, public.categories, public.transactions,
  public.export_templates to authenticated;
grant select on public.wallet_balances to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Bootstraps a new account with a profile, a primary wallet, default categories and
-- export templates. Runs as definer because it fires from auth.users inserts.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  main_wallet_id uuid;
begin
  insert into public.wallets (user_id, name, kind, emoji, description, status_label)
  values (new.id, 'Main Wallet', 'checking', '💳', 'Checking account · Primary', 'Active')
  returning id into main_wallet_id;

  insert into public.profiles (id, full_name, default_wallet_id)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), main_wallet_id);

  insert into public.categories (user_id, name, emoji, color, is_income) values
    (new.id, 'Housing & Utilities', '⚡', 'primary', false),
    (new.id, 'Food & Groceries', '🛒', 'secondary', false),
    (new.id, 'Dining Out', '🍽️', 'secondary', false),
    (new.id, 'Transport', '⛽', 'tertiary', false),
    (new.id, 'Entertainment', '🍿', 'tertiary', false),
    (new.id, 'Bills & Fees', '🧾', 'neutral', false),
    (new.id, 'Income', '💻', 'primary', true);

  insert into public.export_templates (user_id, name, icon, enabled) values
    (new.id, 'Monthly Summary CSV', 'table-chart', true),
    (new.id, 'Tax Deductible Expenses', 'receipt', true),
    (new.id, 'Groceries & Household', 'shopping-bag', false),
    (new.id, 'Credit Card Statement', 'credit-card', true),
    (new.id, 'Recurring Subscriptions', 'autorenew', false),
    (new.id, 'Travel Fund Ledger', 'flight', false),
    (new.id, 'Freelance Income Log', 'work', true),
    (new.id, 'Year-End Audit', 'savings', false);

  return new;
end;
$$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- RPC: split an expense into N equal parts (atomic). Runs as the caller, so RLS applies.
-- ---------------------------------------------------------------------------
create function public.split_transaction(p_transaction_id uuid, p_parts int default 2)
returns setof public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  src public.transactions;
  share numeric(12, 2);
  remainder numeric(12, 2);
  new_id uuid;
  ids uuid[];
  i int;
begin
  if p_parts < 2 or p_parts > 10 then
    raise exception 'parts must be between 2 and 10';
  end if;

  select * into src from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'transaction not found';
  end if;

  share := trunc(src.amount / p_parts, 2);
  if share <= 0 then
    raise exception 'amount too small to split';
  end if;
  remainder := src.amount - share * p_parts;

  update public.transactions
     set amount = share + remainder,
         merchant = left(src.merchant || ' (1/' || p_parts || ')', 80)
   where id = src.id;
  ids := array[src.id];

  for i in 2..p_parts loop
    insert into public.transactions
      (user_id, wallet_id, category_id, kind, amount, merchant, note, occurred_at, status, payment_method)
    values
      (src.user_id, src.wallet_id, src.category_id, src.kind, share,
       left(src.merchant || ' (' || i || '/' || p_parts || ')', 80),
       src.note, src.occurred_at, src.status, src.payment_method)
    returning id into new_id;
    ids := ids || new_id;
  end loop;

  return query
    select * from public.transactions where id = any (ids) order by merchant;
end;
$$;
revoke execute on function public.split_transaction(uuid, int) from public, anon;
grant execute on function public.split_transaction(uuid, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private receipts bucket; objects live under "<user_id>/..."
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/heic', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "receipts: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

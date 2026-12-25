-- Transfers between a user's own wallets, and in-app notifications (budget alerts,
-- transfer receipts, welcome note). Both tables are owner-only under RLS.

-- ---------------------------------------------------------------------------
-- Transfers
-- ---------------------------------------------------------------------------
create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_wallet_id uuid not null,
  to_wallet_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  note text check (char_length(note) <= 200),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (from_wallet_id <> to_wallet_id),
  -- Composite FKs keep both ends inside the owner's wallets. NO ACTION (not cascade) means a
  -- wallet with transfer history can't be deleted on its own, which would silently change the
  -- other wallet's balance; deleting the user still works because user_id cascades first.
  foreign key (from_wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (to_wallet_id, user_id) references public.wallets (id, user_id)
);
create index transfers_user_occurred_idx on public.transfers (user_id, occurred_at desc);
create index transfers_from_wallet_idx on public.transfers (from_wallet_id);
create index transfers_to_wallet_idx on public.transfers (to_wallet_id);

alter table public.transfers enable row level security;

create policy "transfers: select own" on public.transfers
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "transfers: insert own" on public.transfers
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "transfers: delete own" on public.transfers
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.transfers from anon, authenticated;
grant select, insert, delete on public.transfers to authenticated;

-- Balance = opening balance + income - expenses + transfers in - transfers out.
-- Correlated subqueries avoid the row fan-out a multi-table join would cause.
create or replace view public.wallet_balances
with (security_invoker = true) as
select
  w.*,
  w.opening_balance
    + coalesce((
        select sum(case when t.kind = 'income' then t.amount else -t.amount end)
        from public.transactions t
        where t.wallet_id = w.id
      ), 0)
    + coalesce((select sum(x.amount) from public.transfers x where x.to_wallet_id = w.id), 0)
    - coalesce((select sum(x.amount) from public.transfers x where x.from_wallet_id = w.id), 0)
    as balance
from public.wallets w;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create type public.notification_kind as enum ('budget_warning', 'budget_exceeded', 'transfer', 'welcome');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 500),
  transaction_id uuid references public.transactions (id) on delete set null,
  transfer_id uuid references public.transfers (id) on delete set null,
  -- One alert per (user, key), e.g. "budget-80-2026-12", so thresholds fire once a month.
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_transaction_idx on public.notifications (transaction_id);
create index notifications_transfer_idx on public.notifications (transfer_id);

alter table public.notifications enable row level security;

-- Users read, mark read and dismiss their own notifications. There is no insert policy:
-- rows are written only by the security-definer triggers below.
create policy "notifications: select own" on public.notifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "notifications: update own" on public.notifications
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Budget alerts. Months are calendar months in the database time zone (UTC on Supabase).
create function private.notify_budget_on_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  month_start timestamptz := date_trunc('month', new.occurred_at);
  spent numeric(14, 2);
  pct int;
  month_key text := to_char(date_trunc('month', new.occurred_at), 'YYYY-MM');
  month_name text := trim(to_char(date_trunc('month', new.occurred_at), 'Month'));
begin
  if month_start <> date_trunc('month', now()) then
    return new;
  end if;

  select monthly_budget, budget_alert, currency into p from public.profiles where id = new.user_id;
  if not found or not p.budget_alert or p.monthly_budget <= 0 then
    return new;
  end if;

  select coalesce(sum(amount), 0) into spent
    from public.transactions
   where user_id = new.user_id
     and kind = 'expense'
     and occurred_at >= month_start
     and occurred_at < month_start + interval '1 month';
  pct := floor(spent / p.monthly_budget * 100);

  if spent >= p.monthly_budget then
    insert into public.notifications (user_id, kind, title, body, transaction_id, dedupe_key)
    values (
      new.user_id, 'budget_exceeded', month_name || ' budget exceeded',
      'You''ve spent ' || p.currency || ' ' || to_char(spent, 'FM999,999,990.00') || ' of your '
        || p.currency || ' ' || to_char(p.monthly_budget, 'FM999,999,990.00') || ' monthly budget (' || pct || '%).',
      new.id, 'budget-100-' || month_key
    )
    on conflict (user_id, dedupe_key) do nothing;
  elsif spent >= p.monthly_budget * 0.8 then
    insert into public.notifications (user_id, kind, title, body, transaction_id, dedupe_key)
    values (
      new.user_id, 'budget_warning', 'You''ve used ' || pct || '% of your ' || month_name || ' budget',
      p.currency || ' ' || to_char(p.monthly_budget - spent, 'FM999,999,990.00') || ' left to spend this month.',
      new.id, 'budget-80-' || month_key
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  return new;
end;
$$;
revoke execute on function private.notify_budget_on_expense() from public, anon, authenticated;

create trigger transactions_budget_alert
  after insert on public.transactions
  for each row when (new.kind = 'expense')
  execute function private.notify_budget_on_expense();

create function private.notify_transfer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  from_name text;
  to_name text;
  cur text;
begin
  select name into from_name from public.wallets where id = new.from_wallet_id;
  select name into to_name from public.wallets where id = new.to_wallet_id;
  select currency into cur from public.profiles where id = new.user_id;

  insert into public.notifications (user_id, kind, title, body, transfer_id)
  values (
    new.user_id, 'transfer', 'Transfer to ' || to_name,
    'Moved ' || coalesce(cur, 'USD') || ' ' || to_char(new.amount, 'FM999,999,990.00')
      || ' from ' || from_name || ' to ' || to_name || '.',
    new.id
  );
  return new;
end;
$$;
revoke execute on function private.notify_transfer() from public, anon, authenticated;

create trigger transfers_notify
  after insert on public.transfers
  for each row execute function private.notify_transfer();

-- New accounts also get a welcome notification.
create or replace function private.handle_new_user()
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

  insert into public.notifications (user_id, kind, title, body, dedupe_key)
  values (
    new.id, 'welcome', 'Welcome to SpendWise',
    'Budget alerts land here when you reach 80% and 100% of your monthly budget.',
    'welcome'
  );

  return new;
end;
$$;

-- Local development seed: demo account alex@spendwise.app / spendwise-demo
-- mirroring the data shown in the Stitch design. Never run against production.

do $$
declare
  uid uuid := '00000000-0000-4000-8000-00000000a1e5';
  main_id uuid;
  savings_id uuid;
  credit_id uuid;
  invest_id uuid;
  travel_id uuid;
  c_housing uuid;
  c_food uuid;
  c_dining uuid;
  c_transport uuid;
  c_fun uuid;
  c_bills uuid;
  c_income uuid;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    'alex@spendwise.app', extensions.crypt('spendwise-demo', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"full_name":"Alex Morgan"}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', 'alex@spendwise.app', 'email_verified', true),
          'email', now(), now(), now());

  update public.profiles set onboarded = true where id = uid;

  select id into main_id from public.wallets where user_id = uid and name = 'Main Wallet';
  update public.wallets set opening_balance = 0, description = 'Checking account · USD · Primary' where id = main_id;

  insert into public.wallets (user_id, name, kind, emoji, description, status_label, opening_balance)
    values (uid, 'Savings', 'savings', '🏦', 'High-yield account · USD · 4.5% APY', 'Locked', 1400)
    returning id into savings_id;
  insert into public.wallets (user_id, name, kind, emoji, description, status_label, opening_balance)
    values (uid, 'Credit Card', 'credit', '🏧', 'Visa Platinum 4092 · USD', 'Due Soon', 476.49)
    returning id into credit_id;
  insert into public.wallets (user_id, name, kind, emoji, description, status_label, opening_balance)
    values (uid, 'Investment Pot', 'investment', '📈', 'Portfolio cash · USD · Brokerage', 'Growing', 400)
    returning id into invest_id;
  insert into public.wallets (user_id, name, kind, emoji, description, status_label, opening_balance)
    values (uid, 'Travel Fund', 'savings', '✈️', 'Holiday savings · USD · Dedicated', 'Goal Met', 600)
    returning id into travel_id;

  select id into c_housing from public.categories where user_id = uid and name = 'Housing & Utilities';
  select id into c_food from public.categories where user_id = uid and name = 'Food & Groceries';
  select id into c_dining from public.categories where user_id = uid and name = 'Dining Out';
  select id into c_transport from public.categories where user_id = uid and name = 'Transport';
  select id into c_fun from public.categories where user_id = uid and name = 'Entertainment';
  select id into c_bills from public.categories where user_id = uid and name = 'Bills & Fees';
  select id into c_income from public.categories where user_id = uid and name = 'Income';

  insert into public.transactions (user_id, wallet_id, category_id, kind, amount, merchant, occurred_at, status, payment_method) values
    (uid, main_id,   c_food,      'expense', 85.50,   'Trader Joe''s',          now() - interval '2 hours',            'completed', 'Debit card ending in 1180'),
    (uid, main_id,   c_food,      'expense', 142.50,  'Whole Foods Market',     now() - interval '1 day 4 hours',      'completed', 'Mastercard ending in 4092'),
    (uid, credit_id, c_transport, 'expense', 45.00,   'Shell Gas Station',      now() - interval '1 day 6 hours',      'completed', 'Visa ending in 4092'),
    (uid, main_id,   c_income,    'income',  3250.00, 'Salary Deposit',         now() - interval '2 days',             'completed', 'Direct deposit'),
    (uid, main_id,   c_housing,   'expense', 120.00,  'Electric Utility',       now() - interval '3 days',             'completed', 'Auto-pay'),
    (uid, credit_id, c_fun,       'expense', 15.99,   'Netflix Subscription',   now() - interval '3 days 2 hours',     'recurring', 'Visa ending in 4092'),
    (uid, credit_id, c_dining,    'expense', 18.75,   'Chipotle Mexican Grill', now() - interval '5 days',             'completed', 'Visa ending in 4092'),
    (uid, main_id,   c_income,    'income',  650.00,  'Freelance Design',       now() - interval '5 days 3 hours',     'completed', 'Bank transfer'),
    (uid, main_id,   c_housing,   'expense', 1200.00, 'Oakwood Apartments',     now() - interval '7 days',             'completed', 'Bank transfer'),
    (uid, credit_id, c_dining,    'expense', 7.50,    'Blue Bottle Coffee',     now() - interval '9 days',             'completed', 'Visa ending in 4092'),
    (uid, main_id,   c_transport, 'expense', 64.00,   'City Metro Pass',        now() - interval '11 days',            'pending',   'Debit card ending in 1180'),
    (uid, main_id,   c_bills,     'expense', 40.26,   'Phone Bill',             now() - interval '13 days',            'completed', 'Auto-pay'),
    (uid, main_id,   c_food,      'expense', 312.00,  'Costco Wholesale',       now() - interval '35 days',            'completed', 'Debit card ending in 1180'),
    (uid, main_id,   c_housing,   'expense', 1200.00, 'Oakwood Apartments',     now() - interval '37 days',            'completed', 'Bank transfer'),
    (uid, main_id,   c_income,    'income',  3250.00, 'Salary Deposit',         now() - interval '32 days',            'completed', 'Direct deposit');

  insert into public.transfers (user_id, from_wallet_id, to_wallet_id, amount, note, occurred_at) values
    (uid, main_id, travel_id,  150.00, 'Holiday top-up', now() - interval '6 days'),
    (uid, main_id, savings_id, 200.00, 'Monthly saving', now() - interval '4 days');

  -- Triggers stamp notifications with the seed time; date them like the events they describe.
  update public.notifications n set created_at = t.occurred_at
    from public.transfers t where n.transfer_id = t.id and n.user_id = uid;
  update public.notifications set created_at = now() - interval '40 days', read_at = now() - interval '40 days'
    where user_id = uid and kind = 'welcome';
end;
$$;

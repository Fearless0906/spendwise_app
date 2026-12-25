# SpendWise

Expense tracker built with Expo (expo-router), NativeWind, Zod, TanStack Query and Supabase.

- `frontend/` – the Expo app (iOS, Android and web). Routes live in `frontend/src/app/`.
- `supabase/` – database migrations (tables, RLS policies, receipts storage bucket) and local seed data.

## Prerequisites

- Node.js 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli) and Docker, for running the backend locally

## Run locally

```bash
# 1. Start Supabase (applies supabase/migrations and supabase/seed.sql)
supabase start

# 2. Configure the app with the API URL and publishable key printed by `supabase start`
cd frontend
cp .env.example .env.local   # then fill in the two values
npm install

# 3. Run it
npm run web       # or: npm run ios / npm run android
```

The local seed creates a demo account: `alex@spendwise.app` / `spendwise-demo`.
New accounts get a Main Wallet, default categories and export templates automatically.

## Use your own Supabase project

1. Create a project in the Supabase dashboard.
2. Link and push the schema (this changes the hosted database):

   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   `supabase/seed.sql` is for local development only; it is not pushed.
3. Put the project's URL and anon/publishable key (Project Settings → API) into `frontend/.env.local`:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
   ```

## Checks

```bash
cd frontend
npm run typecheck
npm run lint
npm run gen:types   # regenerate src/lib/database.types.ts after a schema change (needs `supabase start`)
```

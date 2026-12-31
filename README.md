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
# On a phone with Expo Go (same Expo SDK as this project):
npx expo start --tunnel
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
4. To use passkeys, turn on Authentication → Passkeys and set the WebAuthn relying party: the
   RP ID is your app's domain (for example `spendwise.app`) and the origins list every web origin
   that signs in. `supabase/config.jsonc` has the local values (`localhost` / `http://localhost:8081`).

## Sign-in and security

- **Face ID / fingerprint sign-in** (iOS and Android): after a password sign-in with
  "Use Face ID to sign in next time" ticked, or from Settings, the email and password are stored in
  the device keychain/keystore with `expo-secure-store` (this device only, only while unlocked) and
  released only after `expo-local-authentication` succeeds.
- **Biometric lock**: when "Biometric Lock" is on in Settings, the app locks on launch and whenever
  it returns from the background until the user authenticates or signs out.
- **Passkeys** use Supabase Auth's WebAuthn support. They work in the browser as-is. On iOS and
  Android they need a development build (not Expo Go, because of `react-native-passkey`) and the
  RP ID domain must trust the app: an `apple-app-site-association` file with `webcredentials` for
  iOS and `assetlinks.json` for Android, plus the matching associated domain in `app.json`.
  In Expo Go the native passkey module is missing, so the app still opens and the Passkey
  button stays disabled.
- On web, the biometric options are shown disabled with a note that they need the mobile app.
- **Expo Go**: every other native module this app uses (`expo-local-authentication`,
  `expo-secure-store`, `expo-image-picker`, and the rest of the Expo SDK 58 set) is included in
  Expo Go. Face ID itself is not available inside iOS Expo Go; the prompt falls back to the
  device passcode.

## Notifications and transfers

- Budget alerts are created by a database trigger when an expense takes the current month's
  spending past 80% and 100% of the monthly budget (once per month each; months are UTC).
  Transfers and new accounts also create notifications. Users can read, mark read and dismiss only
  their own notifications; they cannot insert them.
- Transfers move money between two of the user's own wallets. Wallet balances in
  `wallet_balances` include them, so the total stays the same. A wallet that has transfers cannot
  be deleted until those transfers are deleted.

## Icons

Icons are [Material Symbols](https://fonts.google.com/icons) (Outlined, plus a Filled variant for
active states), shipped as small font subsets in `frontend/assets/fonts/`. After using a new icon
name, run `npm run icons` in `frontend/` to regenerate the subsets and
`src/components/ui/material-symbols.json`; an unknown name fails typecheck.

## SpendWise AI

SpendWise AI is a local assistant. Figures (totals, budgets, reports, unusual spending) are computed
from the signed-in user's rows. The model only categorizes a merchant or explains those figures.
It never runs SQL, never invents totals, and never edits, deletes, or moves money.

**Why this split:** the phone runs llama.cpp at `http://127.0.0.1:8080`. A Supabase Edge Function
cannot reach that address, so `ai-finance` only reads Postgres with the caller's JWT and RLS.
The Expo app calls the Edge Function for figures, then calls llama.cpp itself.

Until `ai-finance` is deployed, the app uses the same calculator on transactions already loaded
through the existing RLS queries.

### What you must deploy or set

This change does **not** create or alter a hosted Supabase project.

1. Apply nothing to the database schema; AI reuses existing tables and RLS.
2. Deploy the Edge Functions when you are ready:
   `supabase functions deploy ai-finance`
   `supabase functions deploy ai-health`
   `supabase functions deploy ai-chat`
   `supabase functions deploy ai-categorize-expense`
   `supabase functions deploy ai-analyze-expenses`
   `supabase functions deploy ai-monthly-report`
   JWT verification stays on (`verify_jwt = true`).
3. Optional Expo env defaults in `frontend/.env.local` (QWEN_* preferred; LOCAL_AI_* still work):
   `EXPO_PUBLIC_QWEN_BASE_URL`, `EXPO_PUBLIC_QWEN_MODEL`, `EXPO_PUBLIC_QWEN_TIMEOUT`.
4. Edge Function secrets, when you deploy: `QWEN_BASE_URL`, `QWEN_MODEL`, `QWEN_TIMEOUT`.
   Deploy `ai-health`, `ai-chat`, `ai-categorize-expense`, `ai-analyze-expenses`, and `ai-monthly-report`
   in addition to `ai-finance`. These are the Supabase equivalents of `/api/ai/health/`,
   `/api/ai/chat/`, `/api/ai/categorize-expense/`, `/api/ai/analyze-expenses/`, and `/api/ai/monthly-report/`.
5. In the app: Settings → SpendWise AI. Default URL is `http://127.0.0.1:8080`.
   Monthly budget can be changed later in Settings.

A hosted Edge Function cannot reach the phone’s `127.0.0.1`. The SpendWise app on the same phone
is what can call that local Qwen server. Do not expose the model port publicly. There is no paid AI fallback.

### Phone connection

- **Expo Go on the same HONOR phone as Termux llama.cpp:** keep `http://127.0.0.1:8080`.
  Loopback stays on the phone, so the app can reach the local server.
- **Expo on a computer, emulator, or web:** `127.0.0.1` is that computer, not the phone.
  Set the Server URL to an address that device can reach. SpendWise does not disable Android
  cleartext blocking or iOS App Transport Security. Production builds may refuse plain HTTP
  except where the OS already allows loopback; prefer a reachable HTTPS URL in that case.

Start llama.cpp with an OpenAI-compatible server, for example:

```bash
./llama-server -m Qwen2.5-1.5B-Instruct-Q4_K_M.gguf --host 127.0.0.1 --port 8080
```

Then open Settings, tap **Test connection**, and use **SpendWise AI**.

## Checks

```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run gen:types   # regenerate src/lib/database.types.ts after a schema change (needs `supabase start`)
```

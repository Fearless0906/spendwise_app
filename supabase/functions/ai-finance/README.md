# ai-finance

Returns trusted spending figures for the signed-in user. Queries run with the caller's JWT, so
existing RLS policies apply. The function does not call llama.cpp and does not accept SQL.

Deploy (when you choose to; this repo change does not deploy it):

```bash
supabase functions deploy ai-finance
```

Local:

```bash
supabase functions serve ai-finance
```

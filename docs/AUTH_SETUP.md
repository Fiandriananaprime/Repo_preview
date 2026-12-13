# Supabase setup — Repo Preview

Repo Preview uses **Supabase Auth** for email/password and social sign-in, and Supabase Postgres for project metadata. Next.js sessions are stored in secure cookies through `@supabase/ssr`.

## 1. Environment variables

Set these in Vercel (Production, Preview and Development):

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable key (safe for browser use when RLS is enabled).
- `NEXT_PUBLIC_SITE_URL`: canonical production URL, e.g. `https://repo-preview.vercel.app`.

Never put a Supabase secret/service-role key in a `NEXT_PUBLIC_*` variable or browser code.

## 2. Configure Auth URLs

In Supabase Dashboard → Authentication → URL Configuration:

- Site URL: `https://repo-preview.vercel.app` (replace with the actual production domain if it differs).
- Add redirect URLs: `https://repo-preview.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`, and the exact Vercel Preview URLs used for testing.

## 3. Enable social providers

In Supabase Dashboard → Authentication → Sign In / Providers, enable each provider and enter its client ID and client secret:

- **GitHub**: provider callback URL shown by Supabase is `https://lwdjgsquztsvywwnjhmm.supabase.co/auth/v1/callback`. Put this URL in the GitHub OAuth App's Authorization callback URL. Do not use the app's `/auth/callback` URL as the GitHub provider callback; that is the final redirect back to Repo Preview.
- **Google**: use the same Supabase provider callback URL in Google Cloud Console.
- **Facebook**: use the same Supabase provider callback URL in Meta for Developers, under Valid OAuth Redirect URIs.

The user-facing sign-in page already supports Google, GitHub and Facebook. Provider credentials must be entered in Supabase before those buttons can authenticate users.

## 4. Database and row-level security

The `repo_preview_projects` migration creates `public.projects` and `public.sandbox_sessions`, both with Row Level Security enabled. Policies restrict each user's rows to `auth.uid()` ownership. Never disable RLS or expose a service-role key to the browser.

## 5. Local development

Copy `.env.example` to `.env.local`, fill the Supabase URL and publishable key, then run `pnpm dev` from the monorepo root.

## 6. Validation

After deployment, test email sign-up, email sign-in, each configured OAuth provider, sign-out, and direct access to `/dashboard` while signed out. Configure email confirmation and SMTP in Supabase Auth settings before production use.

# Authentication and OAuth setup

Repo Preview uses Better Auth, Prisma, and PostgreSQL.

## Environment variables

Set these in Vercel → Project → Settings → Environment Variables:

| Variable | Required | Value |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Supabase, Neon, or self-hosted PostgreSQL) |
| `BETTER_AUTH_SECRET` | Yes | Random secret of at least 32 bytes. Already created as an encrypted Vercel variable for Production, Preview, and Development. |
| `BETTER_AUTH_URL` | Production | `https://repo-preview.vercel.app`. Keep it unset on Preview so Better Auth can infer the preview hostname. |
| `GITHUB_CLIENT_ID` | For GitHub | OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | For GitHub | OAuth App client secret |
| `GOOGLE_CLIENT_ID` | For Google | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | For Google | OAuth client secret |
| `FACEBOOK_CLIENT_ID` | For Facebook | Meta App ID |
| `FACEBOOK_CLIENT_SECRET` | For Facebook | Meta App Secret |

Do not commit real secrets or put provider client secrets in `NEXT_PUBLIC_*` variables.

## OAuth callback URLs

Register the exact callback URL for each provider:

- Google: `https://repo-preview.vercel.app/api/auth/callback/google`
- GitHub: `https://repo-preview.vercel.app/api/auth/callback/github`
- Facebook: `https://repo-preview.vercel.app/api/auth/callback/facebook`

For local development, use `http://localhost:3000/api/auth/callback/{provider}` and set `BETTER_AUTH_URL=http://localhost:3000` in `apps/web/.env.local`.

OAuth providers generally require an exact redirect URI. Use the production domain to test production login. Preview URLs are generated per deployment and must be separately allowlisted if you want OAuth to work there.

## Create provider credentials

### Google

1. Open Google Cloud Console → APIs & Services → Credentials.
2. Configure the OAuth consent screen and add test users while the app is in Testing.
3. Create an OAuth Client ID of type **Web application**.
4. Add `https://repo-preview.vercel.app` under Authorized JavaScript origins.
5. Add `https://repo-preview.vercel.app/api/auth/callback/google` under Authorized redirect URIs.
6. Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

### GitHub

1. Open GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
2. Set the Homepage URL to `https://repo-preview.vercel.app`.
3. Set the Authorization callback URL to `https://repo-preview.vercel.app/api/auth/callback/github`.
4. Generate a client secret and copy both values into `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

### Facebook

1. Open Meta for Developers → My Apps → Create App.
2. Add the **Facebook Login** product and configure its Web OAuth settings.
3. Set the Valid OAuth Redirect URI to `https://repo-preview.vercel.app/api/auth/callback/facebook`.
4. Add `repo-preview.vercel.app` to the app's allowed domains / App Domains and provide the app privacy policy and contact details required by Meta.
5. Copy the App ID and App Secret into `FACEBOOK_CLIENT_ID` and `FACEBOOK_CLIENT_SECRET`.
6. Keep the app in Development mode while testing with app roles; switch to Live only after Meta's required review and policy setup.

## PostgreSQL migration

After setting `DATABASE_URL`, run from the repository root:

```powershell
pnpm --filter @repo-preview/database db:migrate:deploy
```

For local schema development, use:

```powershell
pnpm --filter @repo-preview/database db:migrate
```

The Prisma client is generated automatically by the database workspace build.

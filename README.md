# Repo Preview

A cloud workspace for importing public GitHub repositories and running their development server in isolated Vercel Sandbox microVMs.

## Monorepo

- `apps/web`: Next.js App Router dashboard and authenticated project APIs.
- `apps/api`: Fastify API scaffold.
- `packages/database`: Prisma schema and PostgreSQL models.
- `docs`: architecture and security requirements.

## Implemented

- Supabase authentication and per-user project ownership protected by RLS.
- Import public GitHub repositories by URL and clone each into a dedicated persistent Vercel Sandbox.
- Limit early-access accounts to three imported projects.
- Install Node.js dependencies with lifecycle scripts disabled.
- Start a detected `dev` or `start` script and expose a live preview URL.
- Stop previews, delete projects and their sandboxes, and list saved projects.
- Safely fast-forward from upstream only when the local working tree is clean.

## Current limitations

- Private repositories need a GitHub App installation flow and are not supported yet.
- Runtime supports Node.js projects with a `package.json` and a `dev` or `start` script. Dependency installation currently uses npm.
- The preview port is currently 3000.
- Terminal streaming, editable file browser, screenshot capture, and one-click production deployment are not implemented yet.
- A preview is a development server inside a sandbox, not a production deployment.

## Security

Repository source and scripts are untrusted. Import and execution happen in Vercel Sandbox microVMs, never in the Next.js or Fastify process. Dependency installation disables lifecycle scripts. After installation, sandbox network egress is switched to deny-all before the repository's development script is started. Upstream sync refuses to overwrite a dirty working tree. Supabase RLS scopes project and session records to their owner.

## Environment

The web app uses the existing Supabase URL and publishable key. Sandbox API access uses Vercel's managed OIDC credentials in the deployed Vercel environment. Ensure Sandbox is enabled for the Vercel team/project.

## Local development

Requirements: Node.js 22.19+ and pnpm 9.15.9.

```bash
corepack enable
corepack prepare pnpm@9.15.9 --activate
pnpm install
pnpm --filter @repo-preview/web dev
pnpm --filter @repo-preview/api dev
```

Copy `.env.example` to `.env` and configure Supabase. Sandbox creation requires Vercel Sandbox credentials and is expected to run in the deployed Vercel environment.

## Project links

- Source: https://github.com/Fiandriananaprime/Repo_preview
- Help: https://repo-preview.vercel.app/help
- License: Apache-2.0 (see `LICENSE`).

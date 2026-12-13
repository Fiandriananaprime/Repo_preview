# Repo Preview

A cloud workspace for GitHub repositories. The current release includes Supabase authentication and a workspace interface; repository import and isolated execution are still under development.

## Monorepo

- `apps/web`: Next.js App Router + Tailwind CSS dashboard.
- `apps/api`: Fastify API for project orchestration.
- `packages/database`: Prisma schema and PostgreSQL models.
- `docs`: architecture and security requirements.

## Local development

Requirements: Node.js 22 LTS and pnpm 9.15.9.

```bash
corepack enable
corepack prepare pnpm@9.15.9 --activate
pnpm install
pnpm --filter @repo-preview/web dev
pnpm --filter @repo-preview/api dev
```

Copy `.env.example` to `.env` and configure PostgreSQL before using database features.

## Project links

- Source: https://github.com/Fiandriananaprime/Repo_preview
- Help and support: https://repo-preview.vercel.app/help
- License: Apache-2.0 (see `LICENSE`).

## Security boundary

Repository code is untrusted and must run in an isolated Vercel Sandbox, never in the web or API process. Sandbox sessions must receive no application secrets. Upstream synchronization must detect local modifications and stop for review instead of overwriting them.

## Current status

**Available:** Supabase authentication (including GitHub OAuth), responsive landing and authentication pages, authenticated workspace UI, SEO metadata, web manifest, and help center.

**Not implemented yet:** GitHub repository import/cloning, repository persistence and listing, sandbox lifecycle, dependency installation, live previews, screenshots, upstream synchronization, and deployment orchestration.

The workspace currently displays an interface preview only. Import and execution controls are placeholders and do not run repository code.

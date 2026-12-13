# Repo Preview

A workspace for importing GitHub repositories, running isolated previews, and managing saved projects.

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

## Status

Current status: Supabase authentication, public GitHub import, isolated Node.js previews, preview stop/delete, safe fast-forward upstream sync, a redesigned landing page (interactive repository URL inspector, tabbed product demo, animated sections, FAQ), a responsive workspace, and a help center with feature status are present. Private repositories, terminal streaming, file editing, screenshot capture, and production deployment are not implemented.

Landing page sections live in `apps/web/src/components/landing`. Shared helpers are in `apps/web/src/lib`.

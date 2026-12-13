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

## Project links\n\n- Source: https://github.com/Fiandriananaprime/Repo_preview\n- Help and support: https://repo-preview.vercel.app/help\n- License: Apache-2.0 (see `LICENSE`).\n\n## Security boundary

Repository code is untrusted and must run in an isolated Vercel Sandbox, never in the web or API process. Sandbox sessions must receive no application secrets. Upstream synchronization must detect local modifications and stop for review instead of overwriting them.

## Status

Current status: Supabase authentication, branded landing/auth/workspace UI, SEO metadata, Chromium manifest, and help center are present. Repository import, sandbox lifecycle, screenshots, upstream sync, and deployment are not yet implemented.

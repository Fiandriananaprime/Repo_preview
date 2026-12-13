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

## Features and limitations

- Supabase authentication and per-user project ownership protected by RLS, with a three-project early-access quota.
- Public GitHub repositories can be imported into isolated Vercel Sandbox microVMs and previewed on port 3000.
- Node.js dependencies are installed with lifecycle scripts disabled; previews use npm and a `dev` or `start` script.
- Projects can be stopped, deleted, and safely fast-forwarded from upstream.
- The workspace includes a request/response terminal with a 30-second command limit and a text file editor for files up to 200 KB.
- Terminal commands run only inside the selected project sandbox. File access rejects unsafe paths, checks project-root containment, and does not support binary files.
- Private repositories, interactive terminal streaming, screenshot capture, and production deployment are not implemented.

Requirements: Node.js 22, pnpm 9.15.9, Supabase project and Auth configuration, and Vercel Sandbox enabled in deployed environments.

## Quality checks

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm test
pnpm build
```

Fastify network-level end-to-end smoke tests are included. Full browser end-to-end and sandbox-backed tests require dedicated adapters and credentials. See `docs/testing.md`, `docs/contributing.md`, `docs/architecture.md`, and `docs/troubleshooting.md`.

## Project links

- Source: https://github.com/Fiandriananaprime/Repo_preview
- Help and support: https://repo-preview.vercel.app/help
- License: Apache-2.0 (see `LICENSE`).

## Security boundary

Repository code is untrusted and must run in an isolated Vercel Sandbox, never in the web or API process. Sandbox sessions must receive no application secrets. Upstream synchronization must detect local modifications and stop for review instead of overwriting them.

## Status

Current status: Supabase authentication, public GitHub import, isolated Node.js previews, preview stop/delete, safe fast-forward upstream sync, sandbox terminal and text file editing, a redesigned landing page (interactive repository URL inspector, tabbed product demo, animated sections, FAQ), a responsive workspace, and a help center with feature status are present. Private repositories, terminal streaming, screenshot capture, and production deployment are not implemented.

Landing page sections live in `apps/web/src/components/landing`. Shared helpers are in `apps/web/src/lib`.

# Repo Preview

Repo Preview is a cloud development workspace for importing public GitHub repositories and running previews in isolated Vercel Sandbox microVMs.

## Monorepo

| Path | Responsibility |
| --- | --- |
| apps/web | Next.js App Router, dashboard, authentication, and project APIs |
| apps/api | Fastify API process |
| packages/database | Prisma schema and PostgreSQL migrations |
| docs | Architecture, contribution, testing, and troubleshooting guides |

## Features

- Supabase authentication and per-user project ownership protected by RLS.
- Import public GitHub repositories into dedicated persistent Vercel Sandboxes.
- Three-project early-access quota.
- Node.js dependency installation with lifecycle scripts disabled.
- Development previews on port 3000.
- Stop, delete, and safe fast-forward upstream sync.
- Request/response sandbox terminal with a 30-second command limit.
- Text file browser and editor with a 200 KB file limit.
- Path validation and symlink-aware project-root containment checks.

## Limitations

- Private repositories require a GitHub App installation flow.
- Runtime currently supports Node.js projects with a package.json, npm, and a dev or start script.
- Preview port is fixed at 3000.
- Terminal is not a persistent interactive PTY.
- File editor does not support binary files.
- Screenshot capture and production deployment are not implemented.
- Fastify network-level end-to-end smoke tests are included. Full browser end-to-end tests and sandbox-backed tests require dedicated test adapters and credentials.

## Requirements

- Node.js 22
- pnpm 9.15.9
- Supabase project and Auth configuration
- Vercel Sandbox enabled for deployed environments

## Local setup

    corepack enable
    corepack prepare pnpm@9.15.9 --activate
    pnpm install
    copy .env.example .env
    pnpm --filter @repo-preview/web dev

Start the Fastify API separately:

    pnpm --filter @repo-preview/api dev

Sandbox lifecycle operations require the Vercel Sandbox environment and credentials. They are not expected to work in an ordinary local shell without that setup.

## Quality checks

    pnpm format:check
    pnpm lint
    pnpm typecheck
    pnpm test:unit
    pnpm test:integration
    pnpm test:e2e
    pnpm test
    pnpm build

See docs/testing.md, docs/contributing.md, docs/architecture.md, and docs/troubleshooting.md.

## Help

The in-app Help Center is available at https://repo-preview.vercel.app/help.

## License

Apache-2.0. See LICENSE.

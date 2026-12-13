# Contributing

## Project structure

- apps/web: Next.js application, pages, UI components, and authenticated route handlers.
- apps/web/src/app/api: HTTP route handlers. Keep handlers focused on HTTP concerns and delegate reusable logic to src/lib.
- apps/web/src/lib: validation, sandbox access, and Supabase clients.
- apps/api: Fastify API process and its application factory.
- packages/database: Prisma schema and database migrations.
- docs: architecture, setup, security, testing, and support material.

## Code conventions

- Use TypeScript strict mode.
- Keep route handlers small: parse input, authenticate, call application logic, and map results to HTTP responses.
- Put deterministic validation in pure functions so it can be tested without external services.
- Prefer named functions and descriptive variables over compressed expressions.
- Avoid comments that repeat what the code already says. Explain non-obvious decisions in documentation.
- Never commit secrets, local environment files, generated build output, or dependency directories.
- Never execute imported repository code in the web or API process.

## Before opening a pull request

Run:

    pnpm install
    pnpm format:check
    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm build

Describe behavior changes, security implications, test coverage, and required environment changes in the pull request.

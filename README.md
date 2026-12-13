# Repo Preview

A secure workspace for importing GitHub repositories, running isolated previews, and managing saved projects.

## Planned architecture

- `apps/web`: Next.js App Router + Tailwind CSS dashboard.
- `apps/api`: Fastify API for project orchestration and GitHub integration.
- `packages/database`: Prisma schema and PostgreSQL access.
- `packages/auth`: shared Better Auth configuration and auth types.
- `docs`: architecture, security model, and operations.

## Core safety rules

Repository code is untrusted. It must run in an isolated Vercel Sandbox, never in the web or API process. Sandbox sessions receive no application secrets. Network access, resource limits, preview ports, and lifecycle are controlled by the API. Upstream synchronization must detect local modifications and stop for review instead of overwriting them.

## Development status

Initial repository scaffold. Runtime orchestration, authentication, persistence, and deployment are being implemented incrementally.

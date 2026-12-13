# Architecture

## System boundaries

    Browser
      └── Next.js App Router
            ├── Supabase Auth and Postgres (RLS)
            └── Vercel Sandbox control plane
                  └── Isolated microVM per imported repository

    Fastify API
      └── Health and future service endpoints

## Repository layout

- apps/web/src/app: routes, pages, metadata, and HTTP handlers.
- apps/web/src/components: client and server UI components.
- apps/web/src/lib: pure validation, sandbox lifecycle access, and Supabase clients.
- apps/api/src/app.ts: Fastify application factory, safe to import in tests.
- apps/api/src/server.ts: production process bootstrap.
- packages/database: Prisma data model and migrations.
- docs: architecture, contribution, testing, and troubleshooting guides.

## Project lifecycle

1. Authenticate requests with Supabase getClaims().
2. Validate and normalize GitHub repository URLs using a pure validation module.
3. Verify public repository metadata through GitHub's public API.
4. Enforce the early-access project quota and insert metadata through the user's RLS-scoped Supabase client.
5. Create a named Vercel Sandbox with a shallow Git clone and restricted egress.
6. Install Node dependencies with lifecycle scripts disabled.
7. Deny sandbox network egress before starting untrusted development code.
8. Start the repository's dev or start script and expose a preview URL.
9. Run terminal commands and file operations only within the resolved project root.
10. Stop or delete the sandbox on request.
11. Fetch upstream changes only when the Git working tree is clean, then fast-forward without overwriting local modifications.

## Security boundaries

- Repository code never runs in the Next.js or Fastify process.
- Never pass application secrets, OAuth tokens, or database credentials into repository sandboxes.
- Accept only HTTPS URLs on the exact github.com host.
- Authenticate every management endpoint and rely on RLS for per-user ownership.
- Resolve requested file and working-directory paths before use; symlinks must not escape the project root.
- Enforce sandbox resource, runtime, and concurrency limits.
- Restrict sandbox egress during provisioning, deny it before running untrusted scripts, and restore the deny-all policy after upstream sync.

## Current constraints

- Public GitHub repositories only; private repositories require a GitHub App flow.
- Node.js projects with package.json and a dev or start script only.
- npm is the only dependency installer.
- The preview port is currently 3000.
- Terminal commands are request/response, not a persistent PTY.
- The editor supports text files up to 200 KB.
- Screenshot capture and production deployment are not implemented.

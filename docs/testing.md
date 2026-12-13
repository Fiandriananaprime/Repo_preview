# Testing strategy

Run the full suite with pnpm test; lint, TypeScript checks, tests and production build also run in GitHub Actions.

## Unit tests

Unit tests cover GitHub URL/path validation, sandbox runtime and package-manager detection, and AES-GCM environment encryption. They do not require live credentials, a database, or Vercel Sandboxes.

## Integration tests

The Fastify API suite uses inject to verify health, security headers, CORS and unknown routes.

Supabase integration checks should use separate authenticated users to verify that project, environment-variable and preview RLS rules cannot cross account boundaries. The atomic consume_rate_limit function should be tested with concurrent calls and rollover windows.

## End-to-end tests

The current Playwright browser E2E suite is a public Help Center smoke test; it does not yet exercise authenticated dashboard workflows. The API also has network-level HTTP smoke tests. Project console navigation, notification interactions, file upload/editing and cross-user access still need authenticated browser coverage. Preview startup, PTY, screenshots, persistent log recovery, Sandbox cleanup, private repository clone and Vercel deployment require controlled external test credentials and are not exercised by the default CI suite.

## Security test matrix

- Invalid and foreign project IDs; cross-user requests to every project route.
- Traversal, absolute paths, null bytes, symlinks and files replaced between validation and write.
- Oversized files, uploads, request bodies, command lengths and terminal frames.
- Rate-limit boundary and concurrency behavior in Postgres.
- No secret values in environment GET responses, logs, HTML, or error messages.
- GitHub App state verification, installation-token expiry, and token absence from database rows and sandbox filesystem.
- Sandbox deny-all egress after install, sync, screenshot, and failures.
- Preview idle expiration, cleanup idempotence, and Sandbox recreation.

## Known external validation

The default CI has no Supabase service-role key, GitHub App private key, Vercel Sandbox credentials, or production deployment token. Tests depending on those services must use deterministic adapters or a separately secured integration environment.

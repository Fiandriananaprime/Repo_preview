# Testing strategy

Run the full suite with pnpm test; lint, TypeScript checks, tests and production build also run in GitHub Actions.

## Unit tests

Unit tests cover GitHub URL/path validation, sandbox runtime and package-manager detection, and AES-GCM environment encryption. They do not require live credentials, a database, or Vercel Sandboxes.

## Integration tests

The Fastify API suite uses inject to verify health, security headers, CORS and unknown routes.

Supabase integration checks should use separate authenticated users to verify that project, environment-variable and preview RLS rules cannot cross account boundaries. The atomic consume_rate_limit function should be tested with concurrent calls and rollover windows.

## End-to-end tests

The API has network-level HTTP smoke tests. Browser E2E should cover landing/help/login screens, project console navigation, tabs, upload constraints and error states. Preview startup, PTY, screenshots, sandbox cleanup, private repository clone and Vercel deployment require controlled external test credentials and are not yet exercised by the default CI suite.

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

# Architecture

## Runtime boundaries

```text
Browser → Next.js route handlers → Supabase Auth + Postgres (RLS)
                            └────→ Vercel Sandbox control plane
                                      └→ isolated microVM per imported repository
```

## Implemented repository lifecycle

1. Authenticate each request with Supabase `getClaims()`.
2. Accept only HTTPS GitHub URLs on the exact `github.com` host and normalize owner/repository paths.
3. Verify the repository through GitHub's public API; reject private repositories.
4. Enforce a three-project early-access limit and insert metadata through the user's RLS-scoped Supabase client.
5. Create a named Vercel Sandbox with a shallow Git clone, limited CPU/memory/runtime, and restricted egress.
6. Install Node dependencies with lifecycle scripts disabled.
7. Deny sandbox network egress before starting untrusted development code.
8. Start the repository's `dev` or `start` script and expose a preview route.
9. Persist the preview URL and session state; stop or permanently delete the sandbox on request.
10. Fetch upstream changes only when `git status --porcelain` is empty, then fast-forward without overwriting local modifications.

## Current limitations

- Private repositories require a GitHub App installation and token exchange.
- Runtime supports Node.js `package.json` projects using npm; other package managers and languages need explicit support.
- The preview port is currently 3000.
- Terminal streaming, editable file browser, screenshot capture, and production deployment are not implemented.

## Security requirements

- Never execute repository code in the Next.js or Fastify process.
- Treat repository manifests and scripts as untrusted.
- Never pass application secrets, OAuth tokens, or database credentials into repository sandboxes.
- Validate repository URLs before contacting GitHub; do not accept arbitrary clone URLs.
- Enforce sandbox resource, runtime, and concurrency limits.
- Restrict sandbox egress. This implementation permits GitHub and package registry domains during provisioning, then switches to deny-all before running project scripts. Sync temporarily allows only GitHub and restores deny-all in a `finally` block.
- Authenticate every management endpoint and rely on RLS for per-user project ownership.
- Browser tab closure is not a reliable signal. Use explicit Stop and the configured sandbox timeout.

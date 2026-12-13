# Architecture

## Runtime boundaries

```text
Browser → Next.js web app → Fastify API → PostgreSQL / Prisma
                              └──────→ Vercel Sandbox control plane
                                           └→ isolated microVM per imported repository
```

## Import lifecycle

1. Parse a GitHub URL; reject non-GitHub hosts, malformed paths, and unsupported URL forms.
2. Resolve repository metadata through GitHub and verify access.
3. Create a sandbox with resource and network restrictions.
4. Clone source; inspect manifests and lockfiles without running lifecycle scripts.
5. Detect the package manager and show an editable install command.
6. Install only after confirmation, then launch the chosen development script.
7. Poll the exposed port, persist the preview URL, and capture a thumbnail.
8. Stop on explicit user action, idle expiry, or lifecycle cleanup.

## Upstream synchronization

- Compare the upstream head with the saved base commit.
- Inspect the sandbox working tree before applying an update.
- If local changes exist, preserve the workspace and require a merge/rebase decision.
- If clean, fast-forward to upstream.
- Reinstall only when the effective lockfile changes; restart the preview after a successful update.

## Security requirements

- Repository source and lifecycle scripts are untrusted.
- Never execute repository code in the Next.js or Fastify process.
- Never pass application secrets, OAuth tokens, or database credentials into repository sandboxes.
- Restrict sandbox egress; block cloud metadata/private network ranges and validate redirects.
- Enforce CPU, memory, disk, runtime, and concurrency limits.
- Authenticate management endpoints; never expose sandbox control APIs to browsers.
- Browser tab closure is not a reliable signal. Use explicit Stop, server-side idle TTL, and heartbeat.

## Implementation status

Scaffold currently includes the Next.js dashboard, Fastify health endpoint, Prisma data model, and architecture notes. Repository import, authentication, sandbox orchestration, screenshots, synchronization, and deployment remain to be wired and verified.

# Architecture

## System boundaries

    Browser
      └── Next.js App Router
            ├── Supabase Auth and Postgres (RLS)
            ├── GitHub App installation-token exchange
            └── Vercel Sandbox control plane
                  └── Isolated Firecracker microVM per imported project
                        ├── Preview process and logs (snapshots persisted in Supabase)
                        ├── Authenticated PTY WebSocket
                        ├── Project files and Git checkpoints
                        └── Automatic and periodic Playwright screenshots (private Supabase Storage)

## Project lifecycle

1. Authenticate requests with Supabase getClaims().
2. Validate GitHub repository URLs and use public GitHub metadata or an owner-scoped GitHub App installation token.
3. Enforce project quotas and distributed request limits with a Postgres RPC.
4. Create a named Vercel Sandbox (1 vCPU / 2 GB RAM on Vercel resource model) with restricted egress.
5. For private repositories, clone with a short-lived GitHub installation token supplied only to the Git process environment; never persist it in the sandbox or database.
6. Detect Node framework, package manager, start script and likely port from package.json and lockfiles, or Python FastAPI/Flask/Django/standalone/static entry points from requirements.txt, pyproject.toml and project files.
7. Enforce source and post-install storage limits; install dependencies with lifecycle scripts disabled.
8. Set network egress to deny-all before running untrusted project scripts.
9. Start the preview and an owner-token-protected WebSocket PTY. Only the application server receives project environment variables.
10. Persist preview log snapshots in an owner-scoped PostgreSQL table; keep live polling and fallback reads available after Sandbox expiry.\n11. Capture screenshots after startup and every five minutes for active main and branch previews; store them in a private Supabase Storage bucket with project-owner RLS policies.
12. Store user environment variables encrypted with AES-256-GCM. The UI never reads existing secret values back.
13. Save version checkpoints as Git commits; restoration creates a recovery branch before resetting.
14. Stop or expire previews after the idle timeout. A cron route cleans expired and abandoned Sandboxes.
15. Keep upstream sync fast-forward-only and block it when local changes exist.\n16. Expose startup stages (preparing, installing, starting, checking) to the project console and record lifecycle notifications in the dashboard inbox.

## Security boundaries

- Repository code never runs in the Next.js or Fastify process.
- Never put application secrets, OAuth credentials, the GitHub App private key or the Vercel token into a repository Sandbox.
- GitHub installation tokens are short-lived and are passed through a one-command environment for private clone/fetch only.
- Authenticate management routes and rely on Supabase RLS for per-user ownership.
- AES-256-GCM protects environment-variable values at rest; ENV_ENCRYPTION_KEY remains server-only.
- Rate limits are enforced atomically in Postgres across web instances.
- Resolve requested file and working-directory paths before use; symlinks must not escape the project root.
- Use deny-all egress after dependency installation and after sync or screenshot capture.
- Limit to 1 vCPU (2 GB memory), 2 active previews per user by default, 250 MB source and 1 GB installed Sandbox filesystem by default.
- Sandbox timeout is capped at 30 minutes by this app; actual platform maximums depend on the Vercel plan.

## External setup required

- Apply every file under `supabase/migrations/` in lexical filename order. The migration filenames match the connected Supabase project migration history.
- Set ENV_ENCRYPTION_KEY, CRON_SECRET, and SUPABASE_SERVICE_ROLE_KEY in Vercel Production and Preview environments.
- Create a GitHub App with repository Contents (read) and Metadata (read) permissions, install it for each GitHub account, and set GITHUB_APP_ID, GITHUB_APP_SLUG, and GITHUB_APP_PRIVATE_KEY.
- Set the GitHub App Setup URL to https://repo-preview.vercel.app/api/github/callback.
- Configure the Vercel Cron schedule from vercel.json; plan limits may constrain schedules more frequent than daily.

## Current constraints

- Runtime detection supports Node.js package.json projects and Python projects using FastAPI, Flask, Django, standalone scripts, or static HTML. Python installs use a dedicated virtual environment; additional runtimes such as Go, Rust, Java and PHP still need adapters.
- Terminal sessions are one interactive PTY per Sandbox with two simultaneous socket connections maximum.
- Text editing is limited to 200 KB per file; uploads and binary downloads are limited to 1 MB.
- Screenshot capture installs/uses Playwright Chromium inside the Sandbox and requires the screenshot egress allowlist.
- Version history is stored in local Git commits inside the Sandbox and is not a remote backup.
- Branch and pull-request previews use separate Sandboxes, persistent screenshots, periodic capture, PTY terminal and log panels, with controls for creation, opening, stopping and deletion.
- Production deployment currently uses an authenticated Vercel Git import handoff. It does not automatically deploy uncommitted Sandbox changes; a fully automated Vercel OAuth/project authorization flow remains future work.

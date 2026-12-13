# Troubleshooting

## GitHub repository cannot be imported

- Confirm the URL uses https://github.com/owner/repository.
- Confirm the repository is public.
- Confirm GitHub's public API is reachable and has not rate-limited the request.
- Private repositories are not supported until the GitHub App authorization flow is implemented.

## Sandbox creation fails

- Confirm Vercel Sandbox is enabled for the deployment's team and project.
- Confirm the app runs in the supported Vercel environment with managed Sandbox credentials.
- Check Vercel function logs for Sandbox API errors.
- Confirm the team has available Sandbox capacity.

## Preview does not start

- Confirm the repository has a package.json.
- Confirm it defines a dev or start script.
- Confirm the project can install with npm.
- The current preview expects the server to listen on port 3000 and bind to 0.0.0.0.
- Dependency lifecycle scripts are disabled during installation.

## Terminal command fails

- Commands execute in the project's sandbox directory, not on the host.
- The selected working directory must exist inside the imported project.
- Commands have a 30-second execution limit and output is bounded.
- The terminal is request/response based; it does not yet provide a persistent interactive shell.

## File cannot be opened or saved

- Only text files up to 200 KB are supported.
- Absolute paths, parent traversal, .git, and node_modules are blocked.
- Symlink-resolved paths must remain inside the project directory.

## Upstream sync is blocked

Sync only performs a fast-forward when the local Git working tree is clean. Commit or discard local changes inside the sandbox before retrying. This protects local work from being overwritten.

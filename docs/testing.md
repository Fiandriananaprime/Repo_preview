# Testing strategy

Repo Preview uses multiple test levels. Each level covers a different boundary and should remain fast enough to run in CI.

## Unit tests

Run with pnpm test:unit.

Unit tests cover deterministic functions without a database, network, browser, or sandbox. Current coverage includes GitHub repository URL normalization, path validation, traversal rejection, and project-root containment.

## Integration tests

Run with pnpm test:integration.

Integration tests exercise a real application instance and its registered plugins through Fastify's HTTP injection interface. The API suite verifies the health endpoint, security headers, CORS behavior, and unknown-route handling. It does not require a listening TCP port or external services.

## End-to-end tests

The API has network-level end-to-end smoke tests that start Fastify on an ephemeral TCP port and call it over HTTP. Run them with pnpm test:e2e. A full browser end-to-end suite is not configured yet. It should be added when the web application has stable test authentication and a sandbox adapter that can be replaced with a deterministic test implementation.

The future browser suite should cover login, repository import, preview startup, terminal execution, file editing, upstream sync, and deletion.

## Contract and security tests

API contract tests should verify status codes, response shapes, validation rules, and ownership behavior for each route. Security tests should cover cross-user access, malformed identifiers, path traversal, symlink escapes, command timeouts, output limits, and untrusted repository input.

The current suite covers pure input validation and Fastify HTTP integration. Sandbox-backed ownership and symlink tests still require controllable Supabase and Sandbox adapters.

## CI order

CI runs formatting, lint, type checking, unit and integration tests, then the production build. Fix failures in earlier stages before merging.

# AGENTS.md — New project starter

Instructions for coding agents working in a repository created from `corypahl/template`. Replace this introduction with the project's real purpose, authoritative systems, and user-facing requirements once initialized.

## Work process

- Read the current task/issue, this file, `README.md`, and the relevant files before editing. Treat existing tests and documented decisions as constraints, not invitations to re-architect.
- Keep changes narrow. Do not add frameworks, services, authentication flows, databases, background jobs, or extra UIs unless the feature requires them.
- Follow the owner's requested Git workflow: when explicitly asked to push to `main`, do so after validation; otherwise prefer a focused branch and PR. Never assert a deployment occurred merely because code was committed.
- Before handoff run `npm run check` and any feature-specific tests. Run `npm run deploy:dry-run` for Worker/config changes when available. Report any skipped or failed checks honestly.
- Add deterministic tests for behavior changes. Use fakes/fixtures for external APIs; do not rely on live user accounts, production data, or credentials in CI.
- Update relevant documentation when introducing new operational steps. Do not weaken tests or security checks merely to make builds pass.

## Stack and boundaries

- Default: Node.js 22+, npm, TypeScript, React + Vite, Hono, Cloudflare Workers. Do not assume the new repo needs a monorepo.
- One Worker serves `/api/*` and built frontend assets. React calls the project's own API, not private provider APIs directly. Keep external-provider adapters separate from routes and UI.
- Keep deployment infrastructure explicit and minimal. Cloudflare Workers Builds owns production deployments from `main`; GitHub Actions handles PR validation only. Prefer Cloudflare Cron for server-side schedules.
- Use `America/Detroit` explicitly for app-local dates and schedules when needed; persist precise timestamps in UTC.
- Add D1, R2, KV, external services, and service bindings only when justified. D1 migrations are append-only after deployment; never apply remote migrations during tests/builds.
- Add authentication/authorization before storing or showing private data. The starter health route is public and contains no private data.

## Security / operations

- Never commit or log tokens, service accounts, OAuth secrets, API keys, passwords, or user information. Use ignored `.dev.vars` locally and Cloudflare secrets/secrets-store bindings in production.
- Put non-secret config in `wrangler.jsonc` and environment-specific details in project documentation.
- Cloudflare Access, Google OAuth, production domains, D1 creation, DNS, Play Store signing, and dashboard builds require separate operator configuration. Validate these independently; source code does not prove live setup.
- Avoid broad CORS, unauthenticated private API routes, client-side API secrets, permissive mutation endpoints, and live provider calls from the browser.
- For any new recurring job, define time zone, idempotency, retry/failure behavior, logs, and an operator-visible last-run state.

## Validation

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run deploy:dry-run  # if Worker/deployment config changed
```

See `docs/decisions.md` and `docs/recipes/` for settled defaults and opt-in patterns. Replace template-only guidance as the project develops.

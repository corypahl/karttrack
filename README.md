# Project Template

Reusable starter for new projects in the `corypahl` GitHub account, based on conventions used by the Finances, Second Brain, Smart Home, Fantasy, School, Groceries, Sports, Parental Control, Tracker, and GTA repositories.

This is an **opinionated starting point**, not a copy of an existing production app. The default stack is TypeScript, React + Vite, Hono, and one Cloudflare Worker serving a static web app plus `/api/*`. There is no database, scheduler, authentication, mobile build, or external service until a project actually needs one.

## Start a new project

1. In GitHub, open this repository and select **Use this template → Create a new repository** (the owner first needs to enable **Settings → General → Template repository** on this source repository).
2. Clone the new repository and use Node.js 22 or newer.
3. Run the commands below, substituting a lowercase hyphenated repository/Worker name.

```bash
npm run setup -- my-new-project
npm install
npm run check
```

4. Commit the generated `package-lock.json` and your project-specific changes. Replace the starter title, purpose, and relevant `AGENTS.md` instructions.
5. For local full-stack development, run `npm run dev:worker` and `npm run dev` in **separate terminals**. The Vite UI proxies `/api` requests to Wrangler on port 8787. Alternatively, `npm run dev:worker` alone serves the built UI and API at port 8787.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run setup -- project-slug` | One-time rename of package, Worker, and app title |
| `npm run dev` | Vite web hot reload at http://127.0.0.1:5173 |
| `npm run dev:worker` | Full Worker and previously built UI at http://127.0.0.1:8787 |
| `npm run typecheck` | TypeScript validation |
| `npm run lint` | ESLint |
| `npm test` | Deterministic Vitest tests |
| `npm run build` | Production Vite build |
| `npm run check` | Full local quality gate |
| `npm run deploy:dry-run` | Validate Cloudflare Worker bundling without deploying |
| `npm run deploy` | Run checks, then explicitly deploy the Worker |

## Deployment conventions

Production preference: **Cloudflare Workers Builds connected to `main`**, rather than a GitHub Actions deployment workflow. Configure the Cloudflare build command as `npm run build`, and deploy command as `npx wrangler deploy`, in the new project's Cloudflare dashboard. GitHub Actions here is only a small PR/manual quality gate.

The default `wrangler.jsonc` has no custom hostname or production database IDs. After first setup, configure the intended Worker/domain, Cloudflare account connection, access policy, and any bindings. **This starter is not authenticated**: do not expose private data until Cloudflare Access or application authentication is configured. Do not assume source-code deployment creates DNS, OAuth credentials, D1 databases, routes, or secrets.

See [Deployment](docs/deployment.md), [architecture decisions](docs/decisions.md), and optional recipes under [docs/recipes](docs/recipes) for authentication, D1, cron, Android, and monorepo growth.

## What was intentionally excluded

No copied secrets, OAuth client IDs, D1 database IDs, live URLs, application-specific business logic, auto-merging research workflows, or Android signing material. Those belong to the individual project. No routine GitHub deployment/scheduled workflow: prefer Cloudflare Builds and Cloudflare Cron when appropriate.

## Template maintenance

Keep this source repository generic. Improve reusable tools and guidance here; do not sync existing project-specific changes back into it automatically. When adopting changes from an existing repo, copy **patterns**, not its credentials or production resource identifiers.

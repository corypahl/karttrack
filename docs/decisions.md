# Starter architecture decisions

These are defaults extracted from repeated patterns in the owner's repositories, not hard requirements for every future project. Replace or amend them when a project has a concrete reason.

| Concern | Default | Reason |
| --- | --- | --- |
| Runtime | Cloudflare Worker | Low-cost hosting for web/API services |
| Web UI | React + Vite + TypeScript | Common reusable frontend toolchain |
| API | Hono under `/api/*` | Thin typed route layer; provider APIs stay server-side |
| Dependency manager | npm, Node.js 22+ | Matches the existing repo ecosystem |
| Data | No database until needed; D1 when relational persistence is useful | Avoid binding costs and migration complexity in small tools |
| File storage | R2 only for object storage or binary files | Keep D1 focused on relational records |
| Scheduled work | Cloudflare Cron, not scheduled GitHub Actions, for Worker jobs | Co-locate runtime jobs with Worker config and avoid GitHub minutes |
| Production deployment | Cloudflare Workers Builds from `main` | Avoid duplicate CI deployment pipelines |
| GitHub Actions | Small PR/manual validation workflow | Fast, predictable safety net; no production credentials |
| Auth | Opt in before private functionality; fail closed | Avoid copying app-specific OAuth and permission assumptions |
| Secrets | Cloudflare secrets/secrets store; local `.dev.vars` | No production credentials in source control |
| Validation | typecheck → lint → tests → build | Deterministic checks before publish |
| Time zone | `America/Detroit` for local business rules, UTC for timestamps | Match household context without introducing date drift |
| Repo structure | Single Worker + web app to start | Expand to npm workspaces only with distinct deployable projects |
| AI agents | `AGENTS.md` + per-project docs | Avoid rediscovering settled decisions |
| Mobile | Android release workflow only for apps with Android targets | Avoid platform-specific tooling on every repository |

## Non-negotiable boundaries

- Never copy a provider key, production database ID, service account, cert, session secret, or personal account identifier from another repo.
- Never assume a live deployment, OAuth grant, D1 database, Play publishing configuration, or Cloudflare custom domain exists because a file references it.
- Never route private provider credentials through browser code. The Worker should be the adapter/facade.
- Maintain clear separation between read-only consumers and authoritative write owners for shared integrations.
- Prefer deterministic source-backed behavior and tests to speculative automation.
- Health/readiness indicators must differentiate success, stale, unavailable, and not-yet-run states; don't report an operation as successful without evidence.
- Keep new cron tasks idempotent and observable; preserve existing data when a sync fails.
- D1 schema changes must use append-only migrations once deployed.

## When not to use this stack

Godot games, full Android apps, Expo, and Python pipelines may use their native toolchains instead. Keep `AGENTS.md`, GitHub CI/security conventions, secrets handling, and deployment ownership principles; remove irrelevant React/Worker files rather than forcing all projects into this runtime.

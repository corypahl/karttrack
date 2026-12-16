# Optional recipe: npm workspaces and multiple apps

Start with **one** Worker and one web app. Move to npm workspaces only when there are multiple independently tested/deployed apps or clearly reusable packages.

Suggested layout when a project actually grows:

```text
apps/
  web/
  android/         # optional
workers/
  api/
packages/
  core/
  ui/
docs/
```

At that point, update root `package.json` with the required `workspaces`, replace root scripts with explicit workspace-specific commands, and give each deployable Worker its **own** Wrangler configuration and Cloudflare Builds working directory/deploy command.

## Design rules

- Core/shared packages own types and domain rules, not provider credentials or UI routes.
- Workers own persistence, private provider integration, auth, service bindings, and API adapters.
- React/native clients consume your API, not provider secrets.
- When one domain hosts small related views, prefer paths under one Worker unless independent release/security boundaries justify more Workers.
- For multiple projects using shared data, define one authoritative owner and explicit read interfaces; avoid duplicate sync owners or simultaneous writers.
- Run affected-workspace tests in PR CI, but test all consumers if a shared contract changes.
- Avoid many near-identical deployment workflows; use Cloudflare Builds per deployable app or a carefully scoped deployment matrix when required.

Do not copy existing repos' full set of workflows and dependencies into a new app. Add only what its features and target platform require.

# East Lansing Kart Track
React + Vite, Hono and Cloudflare Workers with D1. Replacement for https://karttrack.com; development remains separate from the existing Bluehost site.

## Foundation
- Public home and native schedule (upcoming list by default, full-season list and calendar options with continuous cross-year month navigation); historical 2026 schedule import.
- Admin schedule create/edit/cancel with audit records and verified Cloudflare Access JWT + explicit email allowlist.
- Native results and class-based scoring management; historical data import and publication require operator review. Eight Racing/Track information pages now use native content. Legacy media must be snapshotted before DNS cutover.
- No Google Sheets runtime dependency. See [results import and scoring](docs/results.md).

## Local
Node 22+, npm install, npm run check. For the local D1 database run `npx wrangler d1 migrations apply karttrack-data --local`, then `npm run dev:worker`. Admin deliberately denies access without valid Access config/token. Local Vite proxy may serve the shell but cannot access admin APIs.

## Cloudflare setup (operator required)
1. The `karttrack-data` database ID is configured in `wrangler.jsonc`; verify it belongs to the intended Cloudflare account.
2. After this repository's main branch and the shared workflow target are merged, use `corypahl/workflows` → Actions → Apply D1 Migrations → `karttrack` → `APPLY`. Verify the database and account before running. Do not run remote migrations during build or CI.
3. Create a Worker custom domain `karttrack.corypahl.dev`; connect Cloudflare Workers Builds to main with build `npm run build` and deploy `npx wrangler deploy`. Workers.dev and preview URLs are disabled.
4. Configure Cloudflare Access with Google identity provider and exact Gmail addresses, covering /admin and /admin/* plus /api/admin and /api/admin/* on the custom domain. Use the same Access application AUD for both path groups (or adjust verification explicitly).
5. Set ACCESS_ISSUER (https://TEAM.cloudflareaccess.com), ACCESS_AUD and ADMIN_ALLOWLIST (comma separated) in Worker environment/secrets. Do not commit email addresses. All listed addresses have full admin permissions. Replace any legacy GMAIL_ALLOWLIST value with ADMIN_ALLOWLIST before deploying this version; remove the old variable after verifying access. Verify anonymous access is denied and allowed identities can publish updates. Admin mutation requests require same-origin Origin header.
6. Do not change karttrack.com DNS, registrar, existing spreadsheets or Bluehost until the new site is validated.

## Remaining
Import race records by season/class; reconcile every published total; add native results entry and standings, announcements, sponsors, content and media; snapshot legacy media; migrate remaining announcements and sponsors; final owner acceptance and DNS/email preservation. See docs/migration.md.

## Mobile verification
The public and admin layouts support narrow phones, tablets and desktop. See `docs/mobile-checklist.md` for the responsive browser test and manual acceptance checklist.

The Info Racing Classes directory and admin class editor use the same season-specific class registrations as Results. Apply migration 0008 before deploying the shared directory.

## Photo gallery setup
Create the private `karttrack-media` R2 bucket before deploying the gallery binding (see [gallery setup](docs/gallery.md)). Apply migration 0009 through the shared D1 migration workflow. Do not enable public R2 access.

## Facebook feed
The homepage includes Latest from the Track with a Facebook link fallback. Apply migration 0010 through the shared migration workflow and follow [Facebook configuration](docs/facebook.md) to enable scheduled Page updates. The feed remains disabled until authorized credentials are configured.

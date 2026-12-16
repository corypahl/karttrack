# Optional recipe: scheduled Worker jobs

Prefer **Cloudflare Cron Triggers** for server-side recurring Worker jobs instead of GitHub Actions schedules. A cron belongs to the Worker that owns its runtime state/data.

## Setup

Add a `triggers.crons` array to `wrangler.jsonc`, and export a Worker `scheduled` handler alongside the HTTP `fetch` handler. A scheduler must not break the HTTP handler.

Cloudflare cron expressions are evaluated in **UTC**. Convert a desired Michigan local time to UTC with daylight-saving considerations: a fixed UTC cron does **not** automatically remain at the same America/Detroit clock hour year-round. For stable local-time behavior, run a lightweight UTC cadence and check the local wall-clock in the handler, with idempotency to prevent duplicate work.

## Required behavior

- Record job name, run start, end, outcome, and latest successful refresh in a durable store when used.
- Make reruns and duplicate invocations safe. Use durable locking/leases when concurrency can corrupt state.
- Distinguish never-run, stale, in-progress, success, and failure in system health.
- Bound API calls, retries, pagination, and timeouts. A failed source must not erase last known valid data.
- Keep runtime secrets out of logs and browser responses.
- Provide a safe way to trigger a one-off refresh or inspect status when needed.
- Choose a schedule based on data freshness needs, not on the easiest possible interval.

Avoid GitHub Actions for periodic production synchronization unless the operation genuinely requires GitHub-hosted tooling.

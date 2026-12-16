# Optional recipe: health, diagnostics, and safe operations

A successful HTTP request does not establish that background refreshes, third-party connections, mobile builds, or D1 migrations succeeded.

## Runtime health

- Keep an unprivileged process health endpoint such as `/api/health` free of sensitive details.
- For authenticated operations, record `last_attempt`, `last_success`, `status`, and a sanitized error category.
- Report **stale**, **unavailable**, and **never-run** separately from healthy.
- Track status per integration/source so one failing provider does not hide another.
- Define sensible data freshness limits and manual retry behavior for each source.

## Deployment health

- Distinguish a passing GitHub CI run, a successful Cloudflare build, and a verified healthy production deploy.
- Confirm deployed Worker routes, scheduled triggers, and bindings in the Cloudflare dashboard or API; don't infer them from files alone.
- When a release changes contracts, be deliberate about cache versioning, rollback, and compatibility.

## Logging and privacy

- Favor structured, bounded logs and actionable diagnostics.
- Never log OAuth tokens, API keys, household personal data, provider raw payloads, or private session details.
- Use correlation/run IDs for debugging and redact identifiers where needed.

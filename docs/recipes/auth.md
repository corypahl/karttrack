# Optional recipe: authentication and private data

**The starter is public and contains no personal data.** Add an access boundary before introducing private routes, account data, third-party tokens, or sensitive assets.

## Choose the right approach

- **Cloudflare Access with Google sign-in** is usually simplest for a small private app. Configure the allowed identities and protect the deployed hostname.
- **App-owned Google OAuth** is appropriate when you require application sessions, fine-grained roles, API-specific authorization, or a native client. It requires distinct OAuth client configuration, server-side token verification, signed session cookies, CSRF/origin protections, and an email allowlist.
- **Machine-to-machine traffic** requires a separate authenticated Worker service binding or server-side bearer validation; do not reuse a browser session credential.

For either approach, do not permit an unprotected `workers.dev`/preview hostname to bypass a protected production domain. If a Worker implements its **own** session check for frontend content, change the asset config to `run_worker_first: true` and ensure the Worker enforces auth on static assets **as well as** API routes. An Access policy attached to a hostname is not automatically attached to every alternate Worker URL.

## Google Cloud and reusable settings

Prefer the existing shared Google Cloud platform project, with a distinct OAuth web client/redirect URI per app when applicable. Exact callback paths vary by implementation; do not copy a different app's callback without checking the route.

Possible shared non-app-specific secret **names** are `MY_EMAIL` and `GMAIL_ALLOWLIST`; the values stay in Cloudflare, never this repo. Do not treat possession of a listed email header or client-provided ID token as verified authentication: signature, issuer, audience, expiration, authorized domain/email, and session integrity require actual checks.

## Implementation checklist

- Require authentication for every private read, mutation, and static asset if the static content itself is sensitive.
- Add explicit authorization, not just Google sign-in, for each resource.
- Store API/refresh tokens only in server-side secret storage or appropriately encrypted persistent storage.
- Use Secure, HttpOnly, SameSite session cookies where relevant; include CSRF/origin checks on mutations.
- Test anonymous, unauthorized, expired-session, and valid-session requests.
- Do not log tokens, personal records, session cookies, or raw provider responses.
- Include a clearly documented logout/session-revocation path.

No auth mock, allowlist, or secret in this template should be mistaken for production auth.

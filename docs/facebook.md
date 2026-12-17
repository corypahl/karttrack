# Facebook Page integration

The homepage shows the three most recent public Page posts beneath Upcoming events. The footer also links to Facebook. Until configured, the link supplied by the owner is used as a fallback; it is a share link and has not been independently resolved to a permanent Page URL.

## Enable in production

1. Apply migration 0010 via the shared corypahl/workflows D1 migration workflow for karttrack after merge.
2. Ask the Facebook Page owner to authorize a Meta developer app with access to the actual public Page. Use Meta's Pages API and appropriate read permissions (pages_read_engagement, and pages_show_list for selecting the managed Page; additional review/permissions may apply depending on app access). Verify the Page is public and the authorization permits republishing its posts on this website. Do not use personal profile, group, unpublished, or restricted content.
3. Get the numeric Page ID and a Page access token using the app's authorized Page access flow. Test GET /{page-id}/published_posts with id,message,created_time,permalink_url,full_picture in Meta's tools. Verify the returned Page is East Lansing Kart Track. Do not paste tokens into GitHub, chat, or logs.
4. Add Worker settings FACEBOOK_PAGE_ID, FACEBOOK_PAGE_URL (canonical public URL), and optionally FACEBOOK_GRAPH_VERSION (default v27.0). Set FACEBOOK_PAGE_ACCESS_TOKEN as a Worker secret. If app settings require appsecret_proof, use a separately reviewed server-side implementation before enabling the app. Credentials can expire or be revoked; reauthorize as needed. Ensure variables are retained across Workers Builds deployments.
5. The Worker cron runs every 15 minutes UTC. Visit /api/admin/facebook/status while signed into existing Cloudflare Access to verify status, last attempt and last success. The anonymous /api/facebook endpoint never returns credentials or provider error details. Confirm the homepage shows the correct three posts and footer link.

## Cache and privacy

Only the latest three posts are kept in one D1 snapshot. Successful refresh replaces the entire snapshot (including an empty result); transient errors retain it for at most 24 hours for display, labeled stale. Authorization errors clear the snapshot immediately. Changing the Page ID or removing configuration prevents serving an old snapshot. The next refresh retries without backoff at the normal 15-minute interval. Do not use this for emergency closures without a direct Facebook link. If authorization is withdrawn, remove the secret and delete the cached row using an authorized operator action. Review Meta Platform Terms and any applicable deletion/retention obligations before production use. Images are referenced from approved Facebook CDN hosts rather than copied to R2; visitors' browsers load them only when visible. No Facebook SDK, iframe, comments or user data are intentionally collected.

## Testing

CI uses synthetic responses, not Meta credentials. Check the native cards at desktop/mobile sizes, fallback with configuration absent, stale cache, and authorization revocation. Confirm the public page works when the provider is unavailable. The website has no Facebook publishing permissions requirement beyond whatever Meta requires for authorized reading; this integration never writes to Facebook.

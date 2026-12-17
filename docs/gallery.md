# Photo gallery

Operator setup before deploying: create the private R2 bucket `karttrack-media` in the same Cloudflare account (Dashboard or `npx wrangler r2 bucket create karttrack-media`). Do not enable public access or an R2 custom domain. Apply migration 0009 via the shared D1 migration workflow; never apply remote migrations in CI. The Worker binding is MEDIA.

The admin API uses existing Access authentication and same-origin mutation checks. New albums can be drafts. Public queries only include published albums; originals remain admin-only. Each upload accepts JPEG/PNG/WebP originals (20 MiB max), plus JPEG display and thumbnail versions (3 MiB and 1 MiB max). The Gallery admin UI uses canvas to resize and remove metadata from public derivatives, uploading one photo at a time through the Worker. No additional API token is needed. No video uploads.

Album deletes require removing photos first. R2 deletion is best-effort after database removal; failed object cleanup is logged and requires operator reconciliation. Database and object storage operations are not atomic. Public responses use no-store so unpublished photos are not served from shared caches.

Legacy gallery photos remain in place until a verified import. Facebook integration is separate. Test with an owner account: draft album, upload, publish, anonymous view, unpublish and verify anonymous photo requests fail, remove photo, remove empty album.

Owners can create a draft from Admin → Gallery, save it, select multiple photos and publish when ready. Images are uploaded sequentially, with per-file failure reporting. The Gallery is under Info; older video links now resolve to the photo gallery. Existing legacy photo albums remain visible below the new albums. Reordering is supported in the API but no drag-and-drop editor is included yet.

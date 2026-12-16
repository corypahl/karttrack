# Owner administration
The /admin workspace defaults to Results. Schedule and Drivers are tabs, not separate required steps. Select season, race date and class; type awarded points; save and publish. The race and class identify a round automatically. Season Grid edits the same results and saves only changed cells in a single D1 batch (up to 80 cells). Blank removes a score, zero is recorded, DNF/DNS/DQ/DSQ are status values. Enter already-awarded points, including any double points. Standings are derived; no formulas are edited by owners.
 
Add a driver inline by selecting a permanent driver profile or creating a new one. Kart numbers are class/season registrations, not identity. A kart correction changes the displayed number for that season/class; historical imported rows retain source names and kart numbers. Season rollover copies the prior class rules and optionally entries, never points. Classes with published results cannot change their counted-score rule via the API. Ties share rank until official rules are verified.
 
## Admin configuration
Set Worker secret or environment variable ADMIN_ALLOWLIST to comma-separated email addresses authorized for administration. All listed users have the same permissions, including advanced class creation, publishing and driver merges. Advanced settings remain collapsed by default to keep daily results entry simple. Cloudflare Access JWT verification, issuer, audience and same-origin mutation checks remain mandatory. Missing or empty ADMIN_ALLOWLIST denies access. Historical results remain read-only; duplicate merges refuse overlapping season/class entries. Names and aliases are suggestions, not proof of identity.
 
## Storage migration
Apply 0004 after 0003. The former scoring_cells table becomes race_results, the authoritative points records; the unused foundation race_results table is retained as legacy_event_results, not used by the application. Scoring rounds link to scheduled points events; historical source labels without an exact unique event can remain unlinked. Cross-class/year result insertion is blocked. A race with recorded rounds cannot be cancelled, reclassified or moved to another season without operator reconciliation. Existing imported totals stay separate from derived totals.
 
Do not run the old import ZIP: its schema and driver identity assumptions are superseded. Generate a new private import and reconcile driver identities and source totals before publishing. No historical driver data belongs in Git.
 
The workflow is deliberately awarded-points entry only. There is no finish-position conversion, timing integration or per-race kart number override yet. Concurrent edits to the same cell are last-write-wins; unrelated cells are not overwritten.

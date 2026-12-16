# Owner administration
Admin opens on Schedule. Click a calendar date to open a popup editor. Empty dates open Add Event; a date with one event opens Edit Event; dates with several events let you select an existing event or add another. Enter Date, Type and Title, then Save to return to the calendar. The simple editor retains existing times, notes, cancellation status and points multiplier when editing; new events use default values. Delete requires confirmation and cannot remove events with linked race history.
 
Results is for entering awarded points: select season, race date and class, then save and publish. The class selector is still required for entering points. Season Grid edits the same records. Blank clears a score; zero counts; DNF/DNS/DQ/DSQ are status values. Inline driver registration and kart correction remain available; no standalone Drivers page. Driver records are retained.
 
Racing Classes lists the selected season's classes. Add, rename or delete unused classes; archived seasons are locked by default. Unlock a season in Racing Classes, Results or Scoring to make corrections. Delete removes empty round placeholders as well as the season class, but refuses classes with driver registrations. Renames affect only the selected season. Use Copy classes from [previous year] to copy missing classes even into a partially populated season. Existing classes and scoring rules are preserved; no points or drivers are copied. Lock the season again when corrections are complete.
 
Scoring applies a single rule to all classes in the selected season: Count All Races (stored as zero) or Count Top X Races (positive integer). The setting is inherited by newly added classes. Changes to published live standings require confirmation and recalculate totals automatically. Changing a historical scoring rule requires unlocking and confirmation; affected totals recalculate. The original imported totals are retained in storage. Existing mixed rules remain intact until an admin saves a season-wide rule.
 
## Admin configuration
ADMIN_ALLOWLIST remains the only authorization list. Cloudflare Access JWT verification and same-origin checks still apply.
 
## Storage
Apply 0005 after 0004. It adds a season-specific class display name. No historical imports are performed. The old pre-0004 import ZIP remains obsolete; use the reviewed importer. Apply 0006 after 0005 to enable season locks and correction flags. Archived rounds are edited by original round ID, including unlinked rounds. Corrected drivers' totals are calculated from current points while untouched rows retain source totals; lock again after editing. Public results omit published classes without recorded results. Driver merge endpoint is retained for maintenance but has no owner UI.

# Results and scoring
The public Results page reads only explicitly published class groups from D1. Admin uses the existing Access JWT and email allowlist; all changes use the existing same-origin check and audit records. New season classes start unpublished. Historic imports are locked against edits: review published totals against recalculations and publish each class explicitly. Points are already awarded values; do not apply a multiplier again. Ties share rank pending confirmation of the official tiebreak policy. Dropped scores use highest numeric values; missing values, zero and status text remain distinct.
 
## Historical import (operator only)
Download each **2022–2026 Race Results** workbook from Google Sheets as Microsoft Excel (.xlsx), without editing the source. Keep downloads outside the repository. Install Python 3 and openpyxl (`python -m pip install openpyxl`). From the repo run:
 
```sh
python scripts/import-results.py 2022=/path/2022.xlsx 2023=/path/2023.xlsx 2024=/path/2024.xlsx 2025=/path/2025.xlsx 2026=/path/2026.xlsx
```
 
The script reads cached values and formulas; check that the Excel export preserved them. It writes ignored local SQL and an audit (counts and row-level discrepancies, no driver names in audit). Known source inspection: 642 entries, 3,090 recorded numeric scores or status markers, highest 10 of 12 for 2022 and 11 of 13 for 2023–2026. Reconcile all totals, stale headers, text-valued points and any formula warnings with the original Sheets before publishing. If cached totals are unavailable, **do not publish**; resolve export first. Imported raw labels and totals are not silently corrected. Separate class-scoped round IDs preserve original columns even when a date is stale or inconsistent. IDs are deterministic by source year/tab/row/column. Re-running the same export is non-destructive (INSERT OR IGNORE); it does not update existing rows from a changed export. Do not use as a sync process.
 
1. Apply migration 0003 locally and run `npx wrangler d1 execute karttrack-data --local --file=results-import.local/results.sql`.
2. Review counts, draft standings and calculated totals in admin; do not publish discrepancies until reconciled. Test admin with a valid Access login in the deployed environment.
3. Apply the append-only migration remotely via shared workflows, then run `npx wrangler d1 execute karttrack-data --remote --file=results-import.local/results.sql` from an authorized local Cloudflare session. Confirm database target first. Keep the SQL file private and never commit it.
4. Publish verified classes from /admin/results. Original Google Sheets/Bluehost remain unchanged.
 
## New races
Create a class for the season, choose the verified count of scores, add drivers and round labels in order, and enter awarded points or status per driver. Blank clears a recorded value; zero is a valid score. Publish the class when ready; changes to a published native class appear immediately. There is no finishing-position-to-points conversion until the track's official points schedule is verified. No global cross-season driver matching is assumed.

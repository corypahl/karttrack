# Results and historical import (migration 0004)
The owner workflow is documented in [owner-admin.md](owner-admin.md). Public results are derived from race results, except historical published totals are retained. Review the historic scoring discrepancies and identity matches before publishing. No raw driver data or generated SQL belongs in Git.

## Historical import
Download the 2022–2026 Race Results workbooks as XLSX into a private folder. Use Python 3 and install openpyxl. Run from the repository:
 
```sh
python scripts/import-results.py 2022=/path/2022.xlsx 2023=/path/2023.xlsx 2024=/path/2024.xlsx 2025=/path/2025.xlsx 2026=/path/2026.xlsx
```
 
This creates an ignored private results-import.local/driver-review.csv and audit.json, not SQL. Exact normalized names are only proposed identity matches; repeated names in the same class/season are separated. Review every match (same name can mean different people), and edit only the driver_id column: matching IDs mean the same person. Use distinct IDs for different people. Do not merge rows of the same driver in a season/class without reconciling the original results. Review the original Sheets if needed; the export changes Google-specific formulas, so compare cached totals against the verified highest 10 (2022) or 11 (2023–2026) numeric scores.

After review, repeat the same command with:

```sh
--identity-map results-import.local/driver-review.csv --approve-identities
```

This produces results.sql; the script verifies mapping completeness and uniqueness and retains original source names, kart numbers, raw score markers, original totals, and import-batch provenance. Historical classes remain unpublished. Known prior counts: 642 entries, 3,090 recorded values/markers. Importing the same approved export again does not duplicate records. It is not a changed-file synchronization or a way to update identities after import.

Apply 0004 locally and test with `npx wrangler d1 execute karttrack-data --local --file=results-import.local/results.sql`. Check record counts, foreign keys, source totals and unresolved date labels. Apply 0004 remotely via corypahl/workflows, then import the same reviewed SQL with `npx wrangler d1 execute karttrack-data --remote --file=results-import.local/results.sql` only against the intended database. Any authorized admin can review each class in Admin and choose Publish reviewed class. Do not use an older results.sql or publish-results.sql from before migration 0004.

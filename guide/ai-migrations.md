## Step 17 Migrations

### Before AI
Migrations were slow and boring. Teams delayed them for years. One big change at night was common.

### With AI
This is one of the strongest areas for AI, because the work repeats and the result can be checked. The usual pattern: small batch, automatic check, retry, human review, slow release.

### Database migration
Example: change `total` (decimal) to `total_cents` (whole number).
- **Datadog.** Moved a live routing service from a key-value store to PostgreSQL. For each method the team gave AI the old code, the new schema and a failing test. Old and new systems ran side by side and were compared. Datadog says strong tests made this safer. Datadog engineering, Jun 2026 Self-reported

**SQL example**

```
-- release 1: add the new column, app writes BOTH
ALTER TABLE bookings ADD COLUMN total_cents bigint;

-- fill old rows in small batches, repeat until 0 rows
UPDATE bookings SET total_cents = round(total * 100)
WHERE id IN (SELECT id FROM bookings
             WHERE total_cents IS NULL ORDER BY id LIMIT 1000);

-- check: this must return 0
SELECT count(*) FROM bookings
WHERE total_cents IS DISTINCT FROM round(total * 100);

-- release 2: app reads total_cents, still writes both
-- release 3: app stops using total
-- days later, after a backup: drop the old column
```

**A human must check:** Ask: “Which statement locks the table, and for how long? Can the old app version still run after each step?” Test on a copy of real data with personal data removed.

### Data migration
Example: import 5 years of bookings from a spreadsheet.
- **Temporal.** Moved its usage and billing data store to ClickHouse and compared old and new results. The comparison found a number overflow that gave negative totals for the largest accounts. AI helped most with cleanup after the move. The team says it cannot claim that AI made the migration faster. Temporal blog, Sep 2026 Self-reported

**Example prompt**

```
Write a script to import old-bookings.csv.
- Never guess. Put bad rows in rejected.csv with a reason.
- Safe to run two times (no double bookings).
- First a dry run: print counts, write nothing.
- At the end compare: rows in, rows saved, rows rejected,
  total money in the file and in the database.
Show me 10 strange rows before you write the rules.
```

**A human must check:** The count and the total money must match exactly. Open 20 random bookings and compare them by eye with the old file.

### API migration
Example: change `GET /v1/bookings` to v2 with a new date format.
- **Google.** Used AI to move Java code from the Joda time library to the standard `java.time`. A tool first maps where the old types are used, and then AI changes the files. People review them as normal code. arXiv 2501.06972, Jan 2025 Company paper

**Example prompt**

```
Find every caller of GET /v1/bookings in this repo.
Make a table: file | which fields it uses | risk.
Also list callers you can NOT see from here
(mobile app, partners, scripts).

Then plan: v2 next to v1, move callers one by one, log who
still uses v1, end date for v1. Do not remove v1.
```

**A human must check:** AI cannot see callers outside the repository. Use server logs to find who still calls v1. Old mobile apps can stay on phones for months.

### Framework and language upgrade
Example: move the app to a new major version of React or Node.
- **Airbnb.** Moved nearly 3,500 test files from Enzyme to React Testing Library in 6 weeks. The hand-work estimate was 1.5 years. AI worked file by file, with checks and retries. Automation finished 97%, and people fixed the rest. Airbnb tech blog, 2025 Self-reported
- **Amazon.** Used Amazon Q Developer to move tens of thousands of production applications from Java 8 or 11 to Java 17. AWS estimates this saved over 4,500 developer-years compared with manual upgrades. This is an estimate, not a measurement, and AWS sells the tool. AWS DevOps blog, Aug 2024 Self-reported
- **Google.** For a change from 32-bit to 64-bit IDs, 80% of the changes in the merged code were fully AI-written. Engineers estimated 50% less total time. In most cases a person had to undo some wrong or unnecessary AI changes. arXiv 2501.06972, Jan 2025 Company paper

**Example prompt**

```
Read the official upgrade guide (link below) first.
1. List the breaking changes that affect THIS repo.
2. Upgrade 3 files as an example. Stop for my review.
3. Then go file by file: change, type check, test.
   Max 5 tries per file, then add it to todo.md.
4. No behaviour changes and no "improvements".
```

**A human must check:** Review the first three files very carefully, because every later file copies them. Upgrade one major version at a time.

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| Old and new versions run at the same time during a release, and one of them breaks. | Use “expand and contract”: add new, use both, remove old later. |
| AI runs a dangerous command on the wrong database. | No production access for AI. Make a backup and test the restore. |
| AI changes a test so that it passes. | Old tests must show the same behaviour. Compare the number of tests before and after. |
| The last 3% takes longer than expected. | Plan time for hand-work. Airbnb needed another week for the last files. |

### Checklist
- Backup made and restore tested
- Each step works with the old and new app
- Dry run on a copy
- Counts and totals match
- Cleanup date written

The full step without AI, with real code

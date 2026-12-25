## Walkthrough A: a bug is found in production
**The story.** On 28 March a guest writes: "I booked 28 to 30 March in London. That is 2 nights, but I paid for 1." All tests are green. What happens now?
FIGURE: bug-prod-1 | Production bug flow

**The road of a production bug. Yellow boxes are decisions or risk. Red is "stop the damage".**

### Step 1. Report
Write facts, not guesses. A good report lets another person see the same problem.

**BUG-142**

```
TITLE     Price is one night too low for 28-30 March 2026
WHERE     Production, version 9f3c2ab, room "Lake View" (Europe/London)
STEPS     1. Open Lake View  2. Choose 28 Mar to 30 Mar  3. Look at the price
EXPECTED  2 nights x 120.00 = 240.00 GBP   (REQ-4)
ACTUAL    1 night = 120.00 GBP
HOW OFTEN Every time for these dates. 1 to 3 April is correct.
PROOF     requestId req-8841, screenshot
```

### Step 2. Triage: how bad is it, and who owns it?

1. Is it real? Try it once.
2. How many users? Ask the data, not your feeling.
3. Is money, data or security touched? If yes, go one level up.
4. Give a severity and one owner.

**SQL**

```
-- How many bookings have a wrong total?
SELECT count(*), sum(nightly_cents * (check_out - check_in) - total_cents) AS missing_cents
FROM bookings
WHERE total_cents <> nightly_cents * (check_out - check_in);
```

| Severity | Rule | Time to fix |
|---|---|---|
| SEV1 | Main use down, data lost, security hole | Now. All stop other work |
| SEV2 | Money wrong or important part broken | Same day |
| SEV3 | There is another way to do it | Next days, normal order |
| SEV4 | Looks bad, no harm | When there is time |

**BUG-142 is SEV2:** the answer is 37 wrong bookings, and new ones arrive each hour.

### Step 3 and 4. Are users hurt right now? Stop the damage first
Ask: did it start with a deploy? If yes, roll back. If a flag controls it, turn the flag off.
Here the bug is old, so a rollback does not help. The quick protection is to block only the broken dates: the API answers "please contact us" for stays over 29 March. This is ugly, but no more wrong prices.

### Step 5. Reproduce
Use the same data and the same **setup** as production. First try on a laptop: price is correct! So the setup is different. Compare: Node version, data, settings, time zone. The production server runs in `Europe/London`, the laptop and CI run in UTC.

**Shell**

```
TZ=UTC           npx vitest run test/nights.test.ts   # green
TZ=Europe/London npx vitest run test/nights.test.ts   # now we can see it
```

**If you cannot reproduce it:** add logs around the place, wait for the next case, compare good and bad requests. Do not "fix" by guessing. You will not know if it worked.

### Step 6. Write a failing test first

**test/nights.test.ts**

```
import { expect, test } from 'vitest';
import { countNights } from '../src/nights.js';

test.each([
  ['2026-05-01', '2026-05-02', 1],   // shortest stay
  ['2026-05-01', '2026-05-08', 7],
  ['2028-02-28', '2028-03-01', 2],   // leap year
  ['2026-03-28', '2026-03-30', 2],   // BUG-142: clocks go forward in London
  ['2026-10-24', '2026-10-26', 2],   // clocks go back
])('%s to %s is %i night(s)', (checkIn, checkOut, nights) => {
  expect(countNights(checkIn, checkOut)).toBe(nights);
});
```

Run it. It **must** be red, for the right reason: "expected 1 to be 2". A test that was never red proves nothing.

### Step 7. Find the root cause

**src/nights.ts (before: wrong)**

```
export function countNights(checkIn: string, checkOut: string): number {
  const from = new Date(`${checkIn}T00:00:00`);   // no "Z": this is LOCAL time
  const to = new Date(`${checkOut}T00:00:00`);
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000);
}
```

| Why? | Answer |
|---|---|
| 1. Why was the price wrong? | countNights returned 1, not 2 |
| 2. Why? | 28 to 30 March is only 47 hours in London, and 47 / 24 is rounded down to 1 |
| 3. Why 47 hours? | Clocks go forward on 29 March. The code used local time |
| 4. Why did tests not find it? | CI runs in UTC, which has no clock change |
| 5. Why did the design allow it? | No rule said "a night is a calendar date, not 24 hours" |

Answers 4 and 5 are the ones to repair forever. Answer 2 is only this one bug.

### Step 8. Fix: the smallest change that repairs the cause

**src/nights.ts**

```
const DAY_MS = 86_400_000;

// A night is a calendar date, not 24 hours. In UTC every day has 24 hours.
export function countNights(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / DAY_MS);
}
```

Then search for brothers of this bug: other code that builds a `Date` from a night. Do not clean up other things in the same PR.

**Shell**

```
git grep -nE "T00:00:00[^Z]|new Date\(.*(checkIn|checkOut)"
```

### Step 9. Review and CI

1. Branch `fix/night-count`. Commit: `fix(booking): count nights by calendar date`, with `Refs: BUG-142`.
2. PR text: cause, fix, test, how to undo.
3. In the same PR: change CI to `TZ: Europe/London`. This repairs answer 4.
4. The reviewer checks: was the test red before? Are there other places? Does old data need repair?
5. CI runs everything. All old tests must still be green. This stops the fix from making a new bug.

### Step 10. Staging
The pipeline builds one image and deploys it to staging. Do the steps from the bug report again, on staging, with the same dates. Expected: 240.00.
Now QA works in this order: **smoke** (staging is alive), **sanity** (the bug is gone, and the neighbours are fine), **regression** (all old tests are green). If the sanity check fails, the ticket goes back to step 5.

### Step 11 and 12. Release and verify in production

1. Canary 5% for 15 minutes. Watch errors and "bookings with wrong total" (must stay at zero).
2. 100%.
3. Do the steps from the report in production. Remove the block on 29 March.
4. Run the triage query again for new bookings: 0 rows.
**Way back.** Is the canary bad? The pipeline goes back to the last image. The old bug is back, but it is known, and we still have the date block. Then return to step 5.

### Step 13. Repair the old data
Fixing the code does not fix the 37 rows. This is a business decision: here the host pays the difference and guests are not charged again. So we do not change the totals, we record them.

1. Make a backup or a copy of the rows first.
2. Write the change as a reviewed script, not by hand.
3. Try it on staging. Run it in a transaction. Check the number of rows before COMMIT.

**SQL**

```
BEGIN;
CREATE TABLE bug_142_affected AS
SELECT id, total_cents, nightly_cents * (check_out - check_in) AS correct_cents
FROM bookings
WHERE total_cents <> nightly_cents * (check_out - check_in);
SELECT count(*) FROM bug_142_affected;   -- expect 37. Another number? ROLLBACK and think.
COMMIT;
```

### Step 14. Tell people
Answer the guest who reported it. Tell the affected hosts. Close the ticket with links to the PR and the test.

### Step 15. Postmortem

**docs/postmortems/2026-03-28-night-count.md**

```
SUMMARY   Stays over a clock change were charged one night too little.
IMPACT    37 bookings, 4,440.00 GBP. From first release to 28 March, 16:10.
TIMELINE  13:20 guest writes   13:45 SEV2, owner named   14:05 dates blocked
          14:50 reproduced     15:30 PR merged           16:10 100% live
CAUSE     Night count used local time. CI ran in UTC, so tests could not see it.
GOOD      Dates were blocked 20 minutes after triage.
LUCKY     A guest was honest and wrote to us. We had no alert.
ACTIONS   1. CI runs in Europe/London                      done
          2. Nightly check: total = nights x price, alert  Sam, 2 April
          3. Lint rule: no local dates for nights          Ana, 9 April
```

### What if it is SEV1? The hotfix road

| Step | Normal fix | Hotfix |
|---|---|---|
| Start from | main | main, if main is safe to release. If not, a branch from the commit that is live now |
| Change size | Small | Smallest possible. A revert is best |
| Tests | Full | New test + full CI. Never skip CI |
| Review | Normal | One person, right now, on a call |
| Staging | Yes | Short smoke test |
| Release | Canary 15 min | Canary 2 to 5 min, then 100% |
| After | Close | Bring the fix into main the same day. Write the postmortem |

### What changed in each stage

| Stage | Change |
|---|---|
| Requirements | REQ-4 gets one line: "a night is a calendar date in the room's place" |
| Use case, ER, API | No change |
| Tests | 4 more cases for countNights, 1 was red before |
| Regression suite | Grows by 4 tests. They run on every PR from now on |
| QA | Sanity check in the ticket |
| CI | Time zone is now Europe/London |
| Release | Normal canary |
| Monitoring | New nightly check with an alert |
| Documents | Bug ticket, PR, postmortem |

### Problems and fixes

| Problem | Fix |
|---|---|
| Two people fix the same bug | One owner in the ticket from triage |
| The bug comes back after 3 months | No test was written. Step 6 is not optional |
| The fix repairs the symptom, for example "add 1 in March" | Ask why until you reach a rule or a missing check |
| The code is fixed but old rows stay wrong | Always ask: did this bug write bad data? |

### Done when
- The new test was red, now it is green
- The person who reported it agrees that it is fixed
- Bad data is repaired or listed
- Something now stops this **type** of bug

AI-STEP: ai-bugs

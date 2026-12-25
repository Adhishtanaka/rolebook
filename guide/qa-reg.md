## QA 9. Regression tests
**What:** run the **old** tests again to see if a new change broke something that worked before.
**When:** the fast set on every PR, the full set every night and before a big release. **Who:** the pipeline. A person reads the failures.
**The most important idea:** you do not "write a regression suite" one day. It **grows**. Every bug and every feature leaves tests behind, and all of them run forever.

### How to add it to the project

1. All unit, integration and API tests are regression tests as soon as they are merged. `npm test` runs them all.
2. Put the bug number in the test name: `BUG-142`.
3. When the set gets slow, split it: a fast set for each PR, the full set at night.
4. Put a small "by hand" list beside it for things a robot cannot judge. Keep it under 30 minutes.
5. If the night run is red, repairing it is the first job in the morning.

### Example: how the RoomBook suite grows

| Event | New tests | Total | What stays protected |
|---|---|---|---|
| Version 1 | 1 night count, 3 booking, 7 API, 1 old price, 1 unpaid hold | 13 | Double booking, double click, error answers |
| BUG-142 fixed | 4 more night counts | 17 | Clock change, leap year, short stay |
| Search bug fixed | 1 search | 18 | Next guest on the day the last one leaves |
| BUG-157 fixed (below) | 1 account | 19 | Big and small letters in an email |
| Cancel feature added | 8 cancel, 4 refund, 4 security | 35 | Refund amounts, one refund only, dates free again |
| Price migration | 0 new. **All old tests run on the old and the new schema** | 35 | Behaviour is the same before and after |

These are the real tests of this guide. All 35 together take only a few seconds.

### When you fix a bug

1. Write the test for the bug. It is red.
2. Fix. It is green.
3. Run the **full** set, because a fix can break something else.
4. Merge both together. The bug can never come back silently.

### When you add a feature

1. Run the old set **before** you start. It must be green. If not, you cannot know who broke what.
2. Add new tests for the feature.
3. Run old + new with the flag **off**: nothing changed for users.
4. Run old + new with the flag **on**.
5. An old test is red? Stop and think. Is it a bug, or did the requirement change? Change an old test **only** if the requirement changed, and write this in the PR.

### When you migrate
A migration should change **nothing** for users. So old tests must be green **without any edits**. Also compare real answers before and after. This is called a golden or snapshot comparison:

**scripts/golden.sh**

```
#!/usr/bin/env bash
# Prints the answer of each URL in a stable form.
# Use: golden.sh http://localhost:3000 < test/golden-urls.txt > before.txt
set -euo pipefail
while read -r path; do
  echo "== $path"
  curl -s --max-time 10 "$1$path" | jq -S .
done
```

**Shell**

```
scripts/golden.sh "$BASE_URL" < test/golden-urls.txt > before.txt
npm run db:migrate                     # then start the new app version
scripts/golden.sh "$BASE_URL" < test/golden-urls.txt > after.txt
diff before.txt after.txt && echo "same behaviour"
```

| Migration | Regression rule |
|---|---|
| Database schema | Old app tests on the new schema (the job in M1), then new app tests |
| Data | Compare counts and values, then the same tests |
| API v1 to v2 | v1 contract tests stay green until the last day of v1 |
| Library or runtime | The same tests with both versions |
| Server or cloud | The full set and the load test on the new side, before the switch |

### Which old tests can my change break?

| You changed | Look first at |
|---|---|
| src/nights.ts | Price, booking, refund, emails |
| src/search.ts | Search, next guest on leaving day, speed |
| Table bookings | Everything. Run the full set |
| Text on a button | E2E tests that use this text |

### Pipeline: the night run

**.github/workflows/nightly.yml**

```
name: nightly-regression
on:
  schedule:
    - cron: '0 2 * * *'     # 02:00 UTC
  workflow_dispatch:         # also a button, for use before a big release
permissions:
  contents: read
jobs:
  full:
    runs-on: ubuntu-24.04
    timeout-minutes: 60
    env:
      BASE_URL: https://staging.roombook.example
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v7
        if: failure()
        with:
          name: playwright-traces
          path: test-results/
```

### Problems and fixes

| Problem | Fix |
|---|---|
| An old test is red, and the developer changes the expected value to make it green | The reviewer must ask: which requirement changed? No requirement, no change |
| The suite takes 50 minutes, so people skip it | Run in parallel, move E2E checks down to API tests, delete tests that check the same thing twice |
| Same bug came back after 6 months | It had no test. "No fix without a test" is a merge rule |
| 5% of the tests are flaky, so everybody ignores red | Repair or remove them this week. A suite that people do not trust is worth nothing |

### Done when
- Each fixed bug has a test with its number
- The full set runs each night without a person
- Old tests change only when a requirement changes
- Somebody owns a red night run

AI-STEP: ai-qa-reg

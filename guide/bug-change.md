## Walkthrough B: a change brings a new bug
**The story.** A developer makes the search faster. The change looks good, but it breaks something that worked: a **regression**. This is what happens at each safety net.
FIGURE: bug-change-1 | Safety nets for a bug made by a change

**Each net can miss something. That is why there are many.**

### The change
The correct code. A stay from 1 to 3 May and a stay from 3 to 5 May do **not** overlap, because the first guest leaves on day 3.

**src/search.ts**

```
import type { Pool } from 'pg';

export async function searchRooms(db: Pool, from: string, to: string, guests: number) {
  const { rows } = await db.query(
    `SELECT r.id, r.title, r.price_cents, r.currency
     FROM rooms r
     WHERE r.capacity >= $3
       AND NOT EXISTS (
         SELECT 1 FROM bookings b
         WHERE b.room_id = r.id
           AND b.status IN ('pending', 'confirmed')
           AND b.check_in < $2 AND b.check_out > $1)
     ORDER BY r.id
     LIMIT 50`, [from, to, guests]);
  return rows;
}
```

**The pull request "make search faster"**

```
-           AND b.check_in < $2 AND b.check_out > $1)
+           AND b.check_in <= $2 AND b.check_out >= $1)
```

One small sign. Now a room looks busy on the day when one guest leaves and the next could arrive. There is no crash and no error in the logs. Hosts only lose bookings.

### Case 1: the CI test catches it (best case)
This test exists because the use case said "the next guest can arrive on the day the last guest leaves":

**test/search.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, expect, test } from 'vitest';
import { createBooking } from '../src/bookings.js';
import { searchRooms } from '../src/search.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());

test('room is free again on the day the last guest leaves', async () => {
  const { rows: [host] } = await db.query(
    `INSERT INTO users (email, name) VALUES ($1, 'Host') RETURNING id`, [`${randomUUID()}@test.example`]);
  const { rows: [room] } = await db.query(
    `INSERT INTO rooms (host_id, title, capacity, price_cents, currency, timezone)
     VALUES ($1, 'Big room', 19, 9000, 'GBP', 'Europe/London') RETURNING id`, [host.id]);
  await createBooking(db, host.id, randomUUID(),
    { roomId: room.id, checkIn: '2026-05-01', checkOut: '2026-05-03', guests: 2 });

  const found = async (from: string, to: string) =>
    (await searchRooms(db, from, to, 19)).some((r) => r.id === room.id);

  expect(await found('2026-05-03', '2026-05-05')).toBe(true);    // the next guest
  expect(await found('2026-05-02', '2026-05-04')).toBe(false);   // real overlap
});
```

**CI output**

```
FAIL  test/search.test.ts > room is free again on the day the last guest leaves
AssertionError: expected false to be true
Merge blocked: required check "test" failed
```

What happens: the merge button is off. The developer corrects the sign and pushes again. **Time lost: 10 minutes. Users hurt: 0.**

### Case 2: no test, but the reviewer sees it
The reviewer asks: "Why is `<` now `<=`? What about a guest who arrives when another leaves?" The developer adds the test above **and** corrects the code. The test is important: the next reviewer may be tired.

### Case 3: it reaches production and the canary sees it

1. **14:00** Canary gets 5% of traffic. Error rate is fine, speed is better.
2. **14:12** The business metric "searches that show at least one room" is 71% on the canary and 83% on the old version.
3. **14:15** The pipeline sees the limit (more than 5 points worse), and sends all traffic to the old image.
4. The team gets a message: "release 4be1c07 rolled back, metric search_has_results".
5. Main still has the bad code. **Revert it on main now**, so that the next deploy does not bring it back.

**Shell**

```
git revert 4be1c07        # makes a new commit that undoes the change
git push origin HEAD:revert/search-speed   # then a PR, CI and a normal release
```

1. Now there is time. Write the missing test, make the speed change again correctly, and release it again.

### Case 4: nobody sees it for two weeks
A host writes: "I have fewer back-to-back guests." There were 60 commits since then. Let Git find the bad one with `git bisect`. It tests the middle commit, then the middle of the rest: 60 commits need about 6 tests.

**Shell**

```
cp test/search.test.ts /tmp/find-bug.test.ts   # the new test, saved outside Git
git bisect start
git bisect bad  HEAD
git bisect good 9f3c2ab                         # the last version that surely worked
git bisect run sh -c 'cp /tmp/find-bug.test.ts test/find-bug.test.ts; npx vitest run test/find-bug.test.ts; r=$?; rm test/find-bug.test.ts; exit $r'
git bisect reset
```

Then continue with Walkthrough A from step 6.

### Which action should I choose?

| Situation | Action |
|---|---|
| Not merged yet | Fix it in the same PR |
| Merged, not released | Revert, or fix in a new PR before the next release |
| Released a short time ago | Roll back the release, then revert on main |
| Released long ago, other work depends on it | Fix forward with a small PR |
| Released together with a migration | Check that the old app works with the new schema, then roll back the app only |

### What changed in each stage

| Stage | Change |
|---|---|
| Requirements | No change |
| Use case UC-1 | New line: "a room is free on the day the last guest leaves" |
| Tests | One new integration test, now part of the regression suite |
| Exploratory testing | Next session looks at search with bookings that touch each other |
| Pipeline | Canary also compares "search has results" |
| Monitoring | This metric gets a chart and an alert |

### Problems and fixes

| Problem | Fix |
|---|---|
| The rollback worked, and the next deploy brings the bug back | Revert on main immediately |
| One PR had the speed change, a refactor and a new button. Which part is bad? | One PR = one change |
| Technical metrics are green, but bookings fall | Always have one or two business metrics in the canary |
| The same area breaks again and again | It is too complex or has few tests. Plan time to repair it |

### Done when
- Main does not contain the bad change
- A test exists that fails with the bad code
- You know which net should have caught it, and you made that net stronger

AI-STEP: ai-bugs

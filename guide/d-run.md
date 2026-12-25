## DevOps 7. Background jobs, on-call and runbooks
**What:** many important things happen without a user: free unpaid rooms, send refunds, make backups. If they stop, **no page shows an error**. So they need their own monitoring. In the video, the example is a nightly repayment job that is late.

### Example: the job that frees unpaid rooms (REQ-7)

**src/worker.ts**

```
import type { Pool } from 'pg';

// Runs every minute. Safe to run twice, and safe with two workers.
export async function expireHolds(db: Pool, holdMinutes = 15): Promise<number> {
  const { rowCount } = await db.query(
    `UPDATE bookings SET status = 'expired'
     WHERE status = 'pending' AND created_at < now() - make_interval(mins => $1)`, [holdMinutes]);
  return rowCount ?? 0;
}
```

**test/worker.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, expect, test } from 'vitest';
import { createBooking } from '../src/bookings.js';
import { expireHolds } from '../src/worker.js';
import { makeRoom, makeUser } from './factory.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());

test('REQ-7: after 15 minutes without payment the dates are free again', async () => {
  const guest = await makeUser(db);
  const stay = { roomId: await makeRoom(db), checkIn: '2027-08-01', checkOut: '2027-08-03', guests: 2 };
  const first = await createBooking(db, guest, randomUUID(), stay);

  await db.query(`UPDATE bookings SET created_at = now() - interval '14 minutes' WHERE id = $1`, [first.id]);
  await expireHolds(db);
  await expect(createBooking(db, guest, randomUUID(), stay)).rejects.toMatchObject({ code: 'room_taken' });

  await db.query(`UPDATE bookings SET created_at = now() - interval '16 minutes' WHERE id = $1`, [first.id]);
  await expireHolds(db);
  await expect(createBooking(db, guest, randomUUID(), stay)).resolves.toMatchObject({ status: 'pending' });
});
```

**The hard case:** the guest pays in minute 14:59, and the message from the provider arrives in minute 16. The booking is already expired. Then try to confirm it again. If another guest has the dates now, refund the money and tell the guest. Write a test for it.

### How to monitor a job
Do not ask "did the job fail?". A job that never started does not fail. Ask: **"is the result there?"**

| Job | Healthy if | Alert if |
|---|---|---|
| Free unpaid rooms | Oldest pending booking is under 20 min | Over 30 min |
| Refunds | Oldest waiting refund is under 10 min | Over 1 hour |
| Nightly report | Finished before 06:00 | Not there at 06:15 |
| Backup | Newest good backup is under 24 hours old | Over 26 hours |

### Example runbook

**docs/runbooks/pending-too-old.md**

```
ALERT     Oldest pending booking is over 30 minutes
MEANS     The worker is not freeing rooms. Guests see "taken" for free rooms.
SEVERITY  SEV2. SEV1 if over 2 hours
CHECK     1. Does the worker run?       Dashboard "Worker", last log line
          2. New deploy in the last hour?  Yes -> roll back first
          3. Database locks?            Runbook "db-locks"
STOP IT   Restart the worker. It is safe to restart at any time.
CHECK OK  Oldest pending goes under 20 min in 2 minutes
STILL BAD Call the second person on the list after 20 minutes
LAST TEST 3 April, by Ravi, on staging
```

### On-call, step by step

1. A list says who is first and who is second, for each week.
2. New people first **watch** a week together with someone who has done it.
3. An alert comes: say "I have it" in the channel. Open the runbook.
4. First understand the impact and stop the damage. Say what you will do **before** you do it.
5. In the morning write what happened. If the alert was not useful, change it or delete it.
6. People who worked at night get rest.

### Problems and fixes

| Problem | Fix |
|---|---|
| The runbook says "check the logs" | Write the exact link and command, and what good looks like |
| The runbook is one year old and wrong | Use it in a practice every 3 months |
| The same person is always called | Share the weeks, and repair the noisy alert |

### Done when
- Each job has a "result is there" check
- Each page alert links to a runbook
- A new person followed the runbook without help

AI-STEP: ai-d-run

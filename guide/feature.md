## Walkthrough C: a new feature (cancel a booking)
**The story.** Guests ask to cancel a booking in the app. Today they must call. Here is each stage, from idea to finished cleanup.
FIGURE: feature-1 | New feature flow: booking cancellation

**The feature road. The migration comes before the code, and the flag is removed at the end.**

### Step 1. Requirement
Ask why first: hosts say calls about cancellation take a lot of time. Success: 80% of cancellations happen without a call.

| ID | Requirement | Check |
|---|---|---|
| REQ-12 | A guest must be able to cancel their own confirmed booking before the check-in day ends | API test |
| REQ-13 | Refund: 100% if 7 or more days before check-in, 50% if 1 to 6 days, 0% on the day | Unit tests at 7, 6, 1, 0 |
| REQ-14 | The dates must be free again immediately | Book the same dates after cancelling |
| REQ-15 | One cancellation must never refund twice | Send two requests at the same time |

**Questions that find bugs now:** "7 days" in whose time zone? The room's. What about 50% of 99.99? Round down to a whole cent. Can a guest undo a cancel? No, they book again.

### Step 2. Use case

| UC-6 | Cancel a booking |
| Before | Guest is signed in and owns the booking. Status is confirmed |
| Main steps | 1. Guest opens the booking and chooses Cancel.
2. System shows the refund amount.
3. Guest confirms.
4. System marks the booking as cancelled and frees the dates.
5. A worker sends the refund.
6. Guest gets an email. |
| 3a | Guest clicks twice: same answer, one refund |
| 3b | It is now after midnight and the refund changed: show the new amount, ask again |
| 4a | Check-in day is over: 409, "too late to cancel" |
| 5a | Payment provider is down: try again later. Booking stays cancelled |

### Step 3. ER change
FIGURE: feature-2 | ER change: bookings gets one optional cancellations row

**We add a table and a new status. We change nothing that exists.**

Why a new table and not four new empty columns in bookings? Most bookings are never cancelled. Also, the primary key booking_id makes a second cancellation impossible (REQ-15).

### Step 4. Design doc and threat check

**docs/design/cancel-booking.md**

```
GOAL      REQ-12 to REQ-15
NOT GOAL  Host cancels, partial stays, special policies per room
DESIGN    One transaction: lock booking, write cancellation, set status.
          Refund is sent later by the worker, with key "refund-<booking id>".
OPTIONS   A. Call the provider inside the request. Rejected: if it times out we do not
             know whether the money moved, and the database lock stays open.
          B. Save first, refund by worker. Chosen: safe to try again.
THREATS   Guest cancels another guest's booking -> owner check in the query, test
          Guest changes the refund amount       -> server calculates it
RELEASE   Flag "cancel-booking": team -> 5% -> 25% -> 100%
UNDO      Flag off. Cancelled bookings stay cancelled. Refunds already queued continue.
METRICS   cancellations per hour, refund errors, oldest waiting refund
```

### Step 5. API compatibility
New endpoint. This is only an addition, so /v1 is still good:

**HTTP**

```
POST /v1/bookings/{id}/cancel
{ "reason": "Change of plans" }

200 OK
{ "status": "cancelled", "refundCents": 24000, "currency": "GBP" }
```

**The hidden risk:** GET /v1/bookings can now return a status that old clients do not know. An old phone app with `switch (status)` may crash.

| Change | Safe for old clients? |
|---|---|
| New endpoint | Yes |
| New optional input field | Yes |
| New output field | Yes, if clients ignore unknown fields |
| New value in a status list | **Only if clients have a default case.** Check this |
| New required input field | No |
| Remove, rename or change the type of a field | No. See M3 |

The fix: first release a client that shows unknown statuses as plain text. For older apps, the server sends "expired" in place of "cancelled" until few people use them.

### Step 6. Migration
Only additions, so the old app keeps working while we deploy.

**db/002_cancellations.sql**

```
-- NOT VALID: check new rows now, check old rows in the next file. The strong lock is very short.
ALTER TABLE bookings DROP CONSTRAINT bookings_status_ok;
ALTER TABLE bookings ADD CONSTRAINT bookings_status_ok
  CHECK (status IN ('pending', 'confirmed', 'expired', 'cancelled')) NOT VALID;

CREATE TABLE cancellations (
  booking_id    uuid PRIMARY KEY REFERENCES bookings (id),
  cancelled_by  uuid NOT NULL REFERENCES users (id),
  reason        text NOT NULL DEFAULT '',
  refund_cents  integer NOT NULL CHECK (refund_cents >= 0),
  refund_status text NOT NULL CHECK (refund_status IN ('none', 'pending', 'done', 'failed')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cancellations_waiting_idx ON cancellations (created_at) WHERE refund_status = 'pending';
```

**db/003_validate_booking_status.sql**

```
ALTER TABLE bookings VALIDATE CONSTRAINT bookings_status_ok;   -- reads all rows, but users can still write
```

The rule `no_double_booking` counts only pending and confirmed bookings. So a cancelled booking frees the dates by itself (REQ-14). A good model makes the next feature easy.

### Step 7. Code behind a flag

**src/cancel.ts**

```
import type { Pool } from 'pg';
import { AppError } from './bookings.js';

// REQ-13. Whole cents, rounded down.
export function refundCents(totalCents: number, daysBefore: number): number {
  if (daysBefore >= 7) return totalCents;
  if (daysBefore >= 1) return Math.floor(totalCents / 2);
  return 0;
}

export async function cancelBooking(db: Pool, bookingId: string, userId: string, reason: string) {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    // FOR UPDATE: a second request waits here until the first one is finished.
    // "Today" is the date at the room, not at the server.
    const { rows: [booking] } = await tx.query(
      `SELECT b.status, b.total_cents, b.currency,
              b.check_in - (now() AT TIME ZONE r.timezone)::date AS days_before
       FROM bookings b JOIN rooms r ON r.id = b.room_id
       WHERE b.id = $1 AND b.guest_id = $2
       FOR UPDATE OF b`, [bookingId, userId]);
    if (!booking) throw new AppError(404, 'booking_not_found');

    if (booking.status !== 'cancelled') {
      if (booking.status !== 'confirmed') throw new AppError(409, 'cannot_cancel');
      if (booking.days_before < 0) throw new AppError(409, 'too_late_to_cancel');
      const refund = refundCents(booking.total_cents, booking.days_before);
      await tx.query(
        `INSERT INTO cancellations (booking_id, cancelled_by, reason, refund_cents, refund_status)
         VALUES ($1, $2, $3, $4, $5)`,
        [bookingId, userId, reason, refund, refund > 0 ? 'pending' : 'none']);
      await tx.query(`UPDATE bookings SET status = 'cancelled' WHERE id = $1`, [bookingId]);
    }
    const { rows: [saved] } = await tx.query(
      'SELECT refund_cents FROM cancellations WHERE booking_id = $1', [bookingId]);
    await tx.query('COMMIT');
    return { status: 'cancelled', refundCents: saved.refund_cents as number, currency: booking.currency as string };
  } catch (err) {
    await tx.query('ROLLBACK');
    throw err;
  } finally {
    tx.release();
  }
}
```

**Route with the flag (inside bookingRoutes)**

```
app.post('/v1/bookings/:id/cancel', async (req) => {
  const user = await requireUser(req);
  if (!isOn('cancel-booking', await flags.get('cancel-booking'), user.id)) {
    throw new AppError(404, 'not_found');      // flag off = the feature does not exist
  }
  const { id } = z.object({ id: z.uuid() }).parse(req.params);
  const { reason } = z.strictObject({ reason: z.string().max(500).default('') }).parse(req.body ?? {});
  return cancelBooking(db, id, user.id, reason);
});
```

Check the flag on the **server**, not only in the UI. A hidden button does not stop a request.

### Step 8. Tests

**test/cancel.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createBooking } from '../src/bookings.js';
import { cancelBooking, refundCents } from '../src/cancel.js';

test.each([[8, 9999], [7, 9999], [6, 4999], [1, 4999], [0, 0]])(
  'REQ-13: %i days before refunds %i cents', (days, refund) => {
    expect(refundCents(9999, days)).toBe(refund);
  });

const db = new Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());
let guestId: string;
let stay: { roomId: string; checkIn: string; checkOut: string; guests: number };
let bookingId: string;

beforeEach(async () => {
  guestId = (await db.query(`INSERT INTO users (email, name) VALUES ($1, 'G') RETURNING id`,
    [`${randomUUID()}@test.example`])).rows[0].id;
  const roomId = (await db.query(
    `INSERT INTO rooms (host_id, title, capacity, price_cents, currency, timezone)
     VALUES ($1, 'Lake View', 2, 12000, 'GBP', 'Europe/London') RETURNING id`, [guestId])).rows[0].id;
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  stay = { roomId, checkIn: day(30), checkOut: day(32), guests: 2 };
  bookingId = (await createBooking(db, guestId, randomUUID(), stay)).id;
  await db.query(`UPDATE bookings SET status = 'confirmed' WHERE id = $1`, [bookingId]);
});

test('REQ-15: two cancels at the same time give one refund', async () => {
  const [a, b] = await Promise.all([
    cancelBooking(db, bookingId, guestId, ''), cancelBooking(db, bookingId, guestId, '')]);
  expect(a).toEqual(b);
  const { rows } = await db.query('SELECT refund_cents FROM cancellations WHERE booking_id = $1', [bookingId]);
  expect(rows).toEqual([{ refund_cents: 24000 }]);
});

test('REQ-14: the dates are free after a cancel', async () => {
  await cancelBooking(db, bookingId, guestId, '');
  await expect(createBooking(db, guestId, randomUUID(), stay)).resolves.toMatchObject({ status: 'pending' });
});

test('another guest cannot cancel my booking', async () => {
  await expect(cancelBooking(db, bookingId, randomUUID(), '')).rejects.toMatchObject({ status: 404 });
});
```

Also run **all old tests**: the regression suite. They prove that the feature did not break booking, search and payment. Run them with the flag off and with the flag on.
Then the parts that need people: one hour of exploratory testing, a keyboard check of the new screen, and UAT with two hosts. The test plan for this feature is in the QA part.

### Step 9. Review and CI: five small PRs, not one big one

| PR | Content | Can it be released alone? |
|---|---|---|
| 1 | Migration 002 | Yes, nothing uses it yet |
| 2 | Migration 003, client accepts unknown statuses | Yes |
| 3 | API code + tests, flag off | Yes, nobody can call it |
| 4 | Worker for refunds + alert | Yes, there are no refunds yet |
| 5 | UI button, flag off | Yes, nobody sees it |

### Step 10. Deploy dark
All five are live, the flag is at 0%. Test in production with your own account on the allow list. Make one real booking, cancel it, and see the real refund.

### Step 11. Rollout

| Day | Who | Look at | Stop if |
|---|---|---|---|
| 1 | Team only | Everything by hand | Any error |
| 2 | 5% | Refund errors, support messages | Refund errors over 1% |
| 4 | 25% | Money: refunds sent = refunds saved | Any difference |
| 7 | 100% | Same | Same |

### Step 12. Monitoring

**SQL**

```
-- Alert if a refund waits longer than 1 hour
SELECT count(*) FROM cancellations
WHERE refund_status = 'pending' AND created_at < now() - interval '1 hour';
```

After 2 weeks look at the goal: do 80% of cancellations happen without a call? If not, talk to users again.

### Step 13. Clean up the flag

1. Flag is at 100% for 2 weeks without problems.
2. Delete the `if`, the old path, and the tests for "flag off".
3. Release this. Only **then** delete the flag from the flag table. In the other order, `isOn` returns false and the feature disappears.

### What changed in each stage

| Stage | Change | File |
|---|---|---|
| Requirements | REQ-12 to REQ-15 | docs/requirements.md |
| Use cases | UC-6 | docs/use-cases.md |
| ER | cancellations, new status | docs/er, db/002, db/003 |
| Design | New doc with threats | docs/design/cancel-booking.md |
| API | One endpoint, one status value | openapi.yaml |
| Test plan and cases | TC-31 to TC-39 | docs/test-plans/cancel-booking.md |
| Tests | Unit, integration, security, E2E for cancel | test/cancel.test.ts, test/refund.test.ts, e2e/cancel.spec.ts |
| Regression suite | All new tests stay in it | npm test, nightly.yml |
| Sign-off | UAT note and release sheet | release ticket |
| Pipeline | No change |  |
| Release | New flag, later deleted | flag table |
| Monitoring | 3 metrics, 1 alert, 1 runbook | alerts/refunds.yml |

### Problems and fixes

| Problem | Fix |
|---|---|
| New feature breaks an old one | Old tests in CI, small PRs, flag |
| Rollback after some bookings are "cancelled", and the old app does not know this status | Release the code that can **read** the new value before the code that **writes** it |
| Refund is sent twice because the worker started again in the middle | Same idempotency key at the provider: `refund-<booking id>` |
| Flag stays forever, and later nobody knows if it can be removed | End date in the ticket when you create the flag |
| Feature is finished but nobody uses it | Look at the success number. Improve it or remove it |

### Done when
- All four requirements have green tests
- 100% of users have it, and money numbers match
- The flag and the old code are deleted
- Docs, OpenAPI and ER diagram show the new state

AI-STEP: ai-feature

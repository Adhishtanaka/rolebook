## QA 4. Integration tests
**What:** your code together with a **real** database.
**When:** every PR. **Who:** the developer.

### How to add it

1. Start the same PostgreSQL version as production: `docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:18`
2. Run the real migrations on it. Never build test tables by hand.
3. Each test makes its own user and room. Then tests cannot disturb each other.
4. In CI the database is a service. See stage 15.

### Test data helper
Many tests need a guest and a room. Write it once:

**test/factory.ts**

```
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

export async function makeUser(db: Pool, email = `${randomUUID()}@test.example`): Promise<string> {
  const { rows: [user] } = await db.query(
    `INSERT INTO users (email, name) VALUES ($1, 'Test') RETURNING id`, [email]);
  return user.id;
}

export async function makeRoom(db: Pool, change: { capacity?: number; price?: number } = {}): Promise<string> {
  const { rows: [room] } = await db.query(
    `INSERT INTO rooms (host_id, title, capacity, price_cents, currency, timezone)
     VALUES ($1, 'Lake View', $2, $3, 'GBP', 'Europe/London') RETURNING id`,
    [await makeUser(db), change.capacity ?? 2, change.price ?? 12000]);
  return room.id;
}
```

### Example
The most important integration tests of RoomBook are in stage 12: two guests at the same time, a double click, and the next guest on the day the last one leaves. Here is one more. It checks what is **saved**, not only what is returned:

**test/price.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, expect, test } from 'vitest';
import { createBooking } from '../src/bookings.js';
import { makeRoom, makeUser } from './factory.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());

test('REQ-4: a later price change does not change an old booking', async () => {
  const roomId = await makeRoom(db, { price: 12000 });
  const booking = await createBooking(db, await makeUser(db), randomUUID(),
    { roomId, checkIn: '2026-05-01', checkOut: '2026-05-03', guests: 2 });

  await db.query('UPDATE rooms SET price_cents = 99000 WHERE id = $1', [roomId]);

  const { rows } = await db.query(
    'SELECT nightly_cents, total_cents FROM bookings WHERE id = $1', [booking.id]);
  expect(rows).toEqual([{ nightly_cents: 12000, total_cents: 24000 }]);
});
```

### Problems and fixes

| Problem | Fix |
|---|---|
| Tests pass alone and fail together | They share data. Each test makes its own rows |
| SQLite in tests, PostgreSQL in production | Use the same database. The double-booking rule does not exist in SQLite |
| Payment provider is slow or offline | Use a small fake server for normal tests, and one nightly test with the provider's test mode |

### Done when
- Each database rule has a test that tries to break it
- Tests can run in any order
- CI uses the same database version as production

AI-STEP: ai-qa-int

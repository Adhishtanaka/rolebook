## QA 13. Security tests
**What:** try to do what must not be possible.
**When:** automatic checks on each PR. A deeper check for new login, payment or permission code. An outside test (penetration test) before a big launch, if you have important data. **Who:** developer, plus a security person for the deep checks.

### How to add it

1. Take the threat table from stage 8. Each threat becomes a test.
2. Scan libraries (`npm audit`), secrets (for example Gitleaks) and the image (for example Trivy) in CI.
3. Scan staging each week with a tool such as OWASP ZAP.
4. **Only test systems that you own or have written permission for.**

### Example

**test/security.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { createBooking } from '../src/bookings.js';
import { cancelBooking } from '../src/cancel.js';
import { makeRoom, makeUser } from './factory.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
let guest: string;
let roomId: string;
const app = buildApp(db, async () => ({ id: guest }));
beforeAll(async () => { guest = await makeUser(db); roomId = await makeRoom(db); });
afterAll(async () => { await app.close(); await db.end(); });
const stay = () => ({ roomId, checkIn: '2027-07-01', checkOut: '2027-07-03', guests: 2 });

test('TC-35: another guest cannot cancel my booking, and nothing changes', async () => {
  const booking = await createBooking(db, guest, randomUUID(), stay());
  await db.query(`UPDATE bookings SET status = 'confirmed' WHERE id = $1`, [booking.id]);

  const attacker = await makeUser(db);
  await expect(cancelBooking(db, booking.id, attacker, '')).rejects.toMatchObject({ status: 404 });

  const { rows } = await db.query('SELECT status FROM bookings WHERE id = $1', [booking.id]);
  expect(rows).toEqual([{ status: 'confirmed' }]);
});

test('the client cannot choose the price', async () => {
  const res = await app.inject({ method: 'POST', url: '/v1/bookings',
    headers: { 'idempotency-key': randomUUID() }, payload: { ...stay(), total_cents: 1 } });
  expect(res.statusCode).toBe(422);
});

test.each([`' OR 1=1 --`, `2027-07-01'; DROP TABLE bookings; --`])('SQL in the date is refused: %s', async (from) => {
  const res = await app.inject({ url: '/v1/rooms', query: { from, to: '2027-07-03', guests: '2' } });
  expect(res.statusCode).toBe(400);
});
```

### Problems and fixes

| Problem | Fix |
|---|---|
| Only the scanner is used. It cannot know that guest A must not see guest B's booking | Write permission tests for each route |
| 200 warnings, all ignored | Repair critical and high ones that your app really uses. Write down why you accept the others, with a date |
| A new route has no permission check | A test that calls every route without login and expects 401 |

### Done when
- Each high threat has a test
- Each route has "not signed in" and "wrong user" tests
- Scans run in CI

AI-STEP: ai-qa-sec

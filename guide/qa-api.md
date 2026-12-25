## QA 5. API and contract tests
**What:** an **API test** sends a request and checks status, body and errors. A **contract test** checks that the shape did not change for clients that already use it.
**When:** every PR. **Who:** backend developer. The app or partner team should agree with the contract.

### How to add it

1. Build the app in one function, so tests can start it without a network port.
2. For each endpoint test: success, bad input, not signed in, not allowed, conflict.
3. Keep `openapi.yaml` in Git. In CI compare it with the version on main.

### Example

**src/app.ts**

```
import Fastify, { type FastifyRequest } from 'fastify';
import type { Pool } from 'pg';
import { bookingRoutes } from './routes.js';
import { searchRooms } from './search.js';

export function buildApp(db: Pool, requireUser: (req: FastifyRequest) => Promise<{ id: string }>) {
  const app = Fastify();
  app.get('/healthz', async () => ({ version: process.env.APP_VERSION ?? 'dev' }));
  app.get<{ Querystring: { from: string; to: string; guests: number } }>('/v1/rooms', {
    schema: { querystring: {
      type: 'object',
      required: ['from', 'to', 'guests'],
      properties: {
        from: { type: 'string', format: 'date' },
        to: { type: 'string', format: 'date' },
        guests: { type: 'integer', minimum: 1, maximum: 20 },
      },
    } },
  }, (req) => searchRooms(db, req.query.from, req.query.to, req.query.guests));
  bookingRoutes(app, db, requireUser);
  return app;
}
```

**test/api.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { AppError } from '../src/bookings.js';
import { makeRoom, makeUser } from './factory.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
// Only in tests: the header says who is signed in. The real app reads the session.
const app = buildApp(db, async (req) => {
  const id = req.headers['x-test-user'];
  if (typeof id !== 'string') throw new AppError(401, 'not_signed_in');
  return { id };
});
let guest: string;
let roomId: string;
beforeAll(async () => { guest = await makeUser(db); roomId = await makeRoom(db); });
afterAll(async () => { await app.close(); await db.end(); });

const book = (body: object, headers: Record<string, string> = { 'x-test-user': guest }) =>
  app.inject({ method: 'POST', url: '/v1/bookings', payload: body,
    headers: { 'idempotency-key': randomUUID(), ...headers } });
const good = () => ({ roomId, checkIn: '2026-07-01', checkOut: '2026-07-03', guests: 2 });

test('contract: a new booking has exactly these fields and types', async () => {
  const res = await book(good());
  expect(res.statusCode).toBe(201);
  expect(res.json()).toEqual({ id: expect.any(String), status: 'pending', total_cents: 24000 });
});

test('409 when the room is taken', async () => {
  const res = await book(good());
  expect(res.statusCode).toBe(409);
  expect(res.json()).toMatchObject({ code: 'room_taken' });
});

test.each([
  ['check-out before check-in', { checkIn: '2026-07-05', checkOut: '2026-07-04' }],
  ['zero guests', { guests: 0 }],
  ['date that does not exist', { checkIn: '2026-02-30' }],
  ['too many guests for the room', { guests: 3 }],
])('422 for %s', async (_name, wrong) => {
  expect((await book({ ...good(), ...wrong })).statusCode).toBe(422);
});

test('401 when not signed in', async () => {
  expect((await book(good(), {})).statusCode).toBe(401);
});
```

Stop breaking changes in the pipeline with oasdiff, a tool that compares two OpenAPI files:

**.github/workflows/ci.yml (extra job)**

```
  api-contract:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 0 }
      - run: git show origin/main:openapi.yaml > /tmp/old.yaml
      - run: |
          docker run --rm -v "$PWD:/new:ro" -v /tmp:/old:ro tufin/oasdiff \
            breaking /old/old.yaml /new/openapi.yaml --fail-on ERR
```

**Example from the video:** the server team changes one field `name` into `first name` and `last name`. The new shape is fine, but phone apps that were not updated crash within minutes. A contract test makes this red before the merge. The safe way to do such a change is in M3.

### Problems and fixes

| Problem | Fix |
|---|---|
| Test checks only "status is 200" | Check the body too. An empty list is also 200 |
| Error answers have no tests | One test for each row in the error table of the API |
| The OpenAPI file and the code are different | Make one from the other, or test real answers against the file |

### Done when
- Each endpoint has tests for success and for each error
- A removed or renamed field makes CI red

AI-STEP: ai-qa-api

## QA 17. Bug reports and the bug life cycle
**What:** a clear report, and the road of the bug from "new" to "closed".
**When:** each time something is not as expected. **Who:** anybody can report. QA checks the fix.
FIGURE: qa-bug-1 | Life cycle of a bug ticket

**The life of a bug ticket. Only a person who did not write the fix can close it.**

### How to add it

1. Make an issue form in the repo, so no important field is forgotten.
2. One bug, one ticket. Search first: does it exist already?
3. Triage each day: **severity** is how bad it is. **Priority** is how soon we fix it. A wrong company name on the home page is low severity and high priority.
4. Close it only after a check on staging and a regression test.

### Example

**.github/ISSUE_TEMPLATE/bug.yml**

```
name: Bug
description: Something does not work as expected
labels: [bug, triage]
body:
  - type: input
    id: version
    attributes: { label: Version and environment, placeholder: 'staging, 7ac91fe, iPhone 15' }
    validations: { required: true }
  - type: textarea
    id: steps
    attributes: { label: Steps to repeat, placeholder: '1. Open ...  2. Choose ...' }
    validations: { required: true }
  - type: textarea
    id: result
    attributes: { label: Expected result and real result }
    validations: { required: true }
  - type: textarea
    id: proof
    attributes: { label: 'Screenshot, request id. Remove names, emails and passwords' }
```

| Bad report | Good report |
|---|---|
| "Login broken!!!" | BUG-157: a second account can be made with the same email in big letters |
| No version, no steps | Staging 7ac91fe. 1. Sign up with ana@test.example. 2. Sign up with ANA@test.example |
| "Please fix" | Expected: "this email already has an account". Real: two accounts, bookings are split |

### QA sends your ticket back. What now?
In the video, a QA engineer moves a finished ticket back with the note "fails when the email has uppercase letters". The developer feels bad for a moment. The good reaction: say "good catch", repeat it, fix it, and add this case to the tests, so it never comes back. It is better that a teammate finds it on Tuesday than a customer on Saturday.
RoomBook has the same bug. Our table says `email text UNIQUE`, but for PostgreSQL `ana@` and `ANA@` are different texts. First the test:

**test/email.test.ts**

```
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, expect, test } from 'vitest';
import { makeUser } from './factory.js';

const db = new Pool({ connectionString: process.env.DATABASE_URL });
afterAll(() => db.end());

test('BUG-157: the same email in big letters is the same account', async () => {
  const email = `ana-${randomUUID()}@test.example`;
  await makeUser(db, email);
  await expect(makeUser(db, email.toUpperCase())).rejects.toMatchObject({ code: '23505' }); // unique rule
});
```

Then look for old rows that break the new rule. If there are any, a person must decide how to join the accounts:

**SQL**

```
SELECT lower(email), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
```

Then the fix, as a migration:

**db/004_users_email_lower.sql**

```
-- no-transaction
CREATE UNIQUE INDEX CONCURRENTLY users_email_lower_idx ON users (lower(email));
```

Your local test database now has such a pair, because the red test made one. Start with an empty database again, or the index cannot be created. The same can happen in production: then the failed index must be dropped first (M1 shows how to find it).
The code for sign-in must now also search with `WHERE lower(email) = lower($1)`.

### Problems and fixes

| Problem | Fix |
|---|---|
| "Cannot repeat" and the ticket is closed | Ask for the request id, version, time zone and account type first |
| Developer closes their own bug | QA or another person checks it on staging |
| 400 old tickets | Each month close what nobody will fix, and say why |
| Real customer data in the screenshot | Remove it before you attach it |

### Done when
- Another person can repeat the bug from the report alone
- It has severity, priority and an owner
- It was closed by someone else, with a regression test

AI-STEP: ai-qa-bug

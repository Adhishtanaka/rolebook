## QA 15. Test data
**What:** the users, rooms and bookings that tests use.
**When:** from the first integration test. **Who:** developer for automated tests, QA for staging.

### How to add it

1. **Automated tests** make their own data with small functions (factory.ts).
2. **Staging** gets a seed script: many rooms, all booking states, strange names.
3. **Never** use real customer data as it is. Make data, or remove personal details first.
4. Keep test accounts in one list: a guest, a host, an admin, a blocked user.
5. Reset staging data on a fixed day, so everybody knows.

### Example: large, strange data for staging

**scripts/seed-staging.sql**

```
INSERT INTO users (email, name, role)
SELECT 'host' || n || '@test.example', 'Host ' || n, 'host' FROM generate_series(1, 100) n;
INSERT INTO users (email, name) VALUES
  ('long@test.example', repeat('Very long name ', 10)),
  ('quote@test.example', 'Siobhán O''Brien'),
  ('emoji@test.example', '李小龙 🏠');

INSERT INTO rooms (host_id, title, capacity, price_cents, currency, timezone)
SELECT u.id, 'Room ' || n, 1 + n % 6, 5000 + (n * 137) % 30000, 'GBP',
       (ARRAY['Europe/London', 'Asia/Colombo', 'America/New_York'])[1 + n % 3]
FROM users u CROSS JOIN generate_series(1, 100) n WHERE u.role = 'host';
```

### Example: remove personal data from a copy

**scripts/anonymise.sql**

```
-- Run this on the COPY, before anybody gets access to it. Never on production.
UPDATE users SET email = id || '@test.example', name = 'Guest ' || left(id::text, 8);
UPDATE cancellations SET reason = '';          -- free text can contain anything
UPDATE payments SET provider_ref = 'test-' || id;
```

Look at **every** column with free text, and at files and logs. Small groups of facts can also show who a person is. In many countries the law (for example GDPR in Europe) has rules about this.

### Problems and fixes

| Problem | Fix |
|---|---|
| Tests need "user 5", and someone deleted it | Each test makes what it needs |
| Data on staging is too clean | Add long names, emoji, old bookings, missing values |
| Real customer emails got a test message | Change all addresses and block outgoing email on staging |
| Tests with fixed dates fail next year | Use dates relative to today when the code looks at "today" |

### Done when
- Tests make their own data
- Staging can be filled again with one command
- No real personal data outside production

AI-STEP: ai-qa-data

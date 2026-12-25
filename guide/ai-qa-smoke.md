### 7. Smoke tests
**AI helps:** AI writes the small script and explains a failure from the logs.
**Typical trap:** An AI agent that “tests” production and makes real bookings.

**Example prompt**

```
Write scripts/smoke.sh for our app: version is the new one,
search answers 200, booking without login answers 401.
Read-only, under 1 minute, exit 1 on the first failure.
```

**A human must check:** The script is read-only in production. The rollback starts from a fixed rule, not from an AI opinion.
The full step, with code

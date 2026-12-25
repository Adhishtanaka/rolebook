### 3. Unit tests
**AI helps:** AI writes the test table and a rule that must always be true. It can also break the code on purpose, to see if the tests notice.
**Typical trap:** **The same wrong idea is in the code and in the test.** See the email example above.

**Example prompt**

```
Write unit tests for refundCents from the rule in
docs/requirements.md. Do NOT open src/cancel.ts first.
Then change >= to > in the code, run the tests, show me which
one fails, and put the code back.
```

**A human must check:** See each test red once. Read the expected values yourself.
The full step, with code

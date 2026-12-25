## QA 3. Unit tests
**What:** a test for one small rule, without database or network.
**When:** while you write the code. It runs on each save and in each PR. **Who:** the developer.

### How to add it

1. `npm install --save-dev vitest`
2. Put rules in **pure functions**: same input, same output. `refundCents(total, days)` is easy to test. A function that also reads the clock and the database is not.
3. Put the file in `test/` with the same name: `cancel.ts` and `cancel.test.ts`.
4. Run `npx vitest` while you work. CI runs `npm test`.

### Example
Three parts: prepare, do, check. Use a table when the only difference is the data:

**test/refund.test.ts**

```
import { expect, test } from 'vitest';
import { refundCents } from '../src/cancel.js';

test.each([
  { id: 'TC-31', days: 7, refund: 9999 },
  { id: 'TC-32', days: 6, refund: 4999 },   // half a cent is rounded down
  { id: 'TC-33', days: 0, refund: 0 },
])('$id REQ-13: $days days before gives $refund', ({ days, refund }) => {
  expect(refundCents(9999, days)).toBe(refund);
});

test('REQ-13: a refund is never more than the price and never negative', () => {
  for (let total = 0; total <= 500; total += 1) {
    for (let days = -2; days <= 10; days += 1) {
      const refund = refundCents(total, days);
      expect(refund).toBeGreaterThanOrEqual(0);
      expect(refund).toBeLessThanOrEqual(total);
    }
  }
});
```

The second test does not check one value. It checks a **rule that is always true**, for thousands of values.

### Is the test good? Break the code on purpose
Change `>= 7` to `> 7`. TC-31 must become red. If all tests stay green, the tests are too weak. Tools like Stryker do this automatically (mutation testing).

### Problems and fixes

| Problem | Fix |
|---|---|
| Test uses the real clock and fails at midnight | Give the date as an argument |
| Everything is replaced by a fake (mock), so the test only checks the fakes | Mock only the outside world, such as payment. Test SQL in integration tests |
| One test checks 15 things | One behaviour per test. The name tells you what is broken |

### Done when
- Each rule with "if" or a calculation has unit tests
- You saw each test red once
- The whole set takes only seconds

AI-STEP: ai-qa-unit

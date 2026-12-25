### 2. Test cases
**AI helps:** AI makes dozens of cases quickly: borders, wrong input, two users at the same time.
**Typical trap:** 100 cases, but the one that costs money is missing.

**Example prompt**

```
Make a table of test cases for the refund rule:
100% at 7+ days, 50% at 1 to 6 days, 0% on the day.
Columns: ID, requirement, start state, action, expected result.
Include borders, half cents, time zones, double click, wrong user.
Mark each case where the requirement is NOT clear. Do not guess.
```

**A human must check:** Take the expected result from the requirement. Are the important cases there? Delete cases that test the same thing twice.
The full step, with code

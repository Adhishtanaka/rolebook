### 15. Test data
**AI helps:** AI makes many invented guests with long names, emoji and rare cases.
**Typical trap:** A copy of production is pasted into a chat to “make similar data”.

**Example prompt**

```
Write a SQL seed for staging: 100 hosts, 10,000 rooms, bookings in
every status, 3 time zones. Invented names only, emails end with
@test.example. Same result on each run.
```

**A human must check:** No real personal data goes into the prompt. Check that totals and dates are possible.
The full step, with code

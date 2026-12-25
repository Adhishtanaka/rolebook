### 16. Test environments
**AI helps:** AI compares two setting files and explains why staging and production are different.
**Typical trap:** The agent has one key that works everywhere.

**Example prompt**

```
Compare these two lists of setting NAMES (no values): staging and
production. What is missing on one side? What could make a test
pass on staging and fail in production?
```

**A human must check:** AI gets staging access only. Send it setting names, never secret values.
The full step, with code

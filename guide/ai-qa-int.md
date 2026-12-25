### 4. Integration tests
**AI helps:** AI writes the setup code and helper functions, and suggests race conditions.
**Typical trap:** AI replaces the database with a fake because that is easier.

**Example prompt**

```
Write an integration test: two guests book the same room at
the same moment. Use the real PostgreSQL from DATABASE_URL and
the helpers in test/factory.ts. No mocks. Check the rows in the
table, not only the return value.
```

**A human must check:** Is it a real database with the real migrations? Does the test check what was saved?
The full step, with code

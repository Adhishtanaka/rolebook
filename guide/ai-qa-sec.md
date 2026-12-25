### 13. Security tests
**AI helps:** AI writes “wrong user” tests for each route and explains scanner results.
**Typical trap:** AI says “no problems found”, and you stop looking.

**Example prompt**

```
List every API route. For each: who may call it, by our rules in
docs/requirements.md? Then write tests: no login -> 401,
wrong user -> 404 and nothing changed in the database.
If a rule is missing, ask me.
```

**A human must check:** Permission rules come from you. A person reviews login, payment and admin code. Test only systems that you own.
The full step, with code

### 11. Shared starting point
**AI helps:** AI makes a new repo from your template and moves old repos to it, one by one.
**Typical trap:** Every AI session invents a new pipeline style.

**Example prompt**

```
Compare this repo with our template repo. List the differences in
CI, Docker and security checks. Suggest small pull requests, one
topic each. Keep what is special in this app, and say why.
```

**A human must check:** One person owns the template. A mistake in it goes to every app.
The full step, with code

### Checklist
- AI has no production write key
- All changes go through a pull request
- Plans were read by a person before apply
- Every command in a runbook was tried
- Restore and rollback were done by a person this quarter
- AI cost is part of the budget

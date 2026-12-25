### 5. API and contract tests
**AI helps:** AI writes one test for each error answer, and explains the differences between two OpenAPI files.
**Typical trap:** AI “cleans up” a field name and updates the test too. All is green, and old phone apps crash.

**Example prompt**

```
Compare openapi.yaml on this branch with main.
List every change: safe or breaking for an OLD client, and why.
A new value in a status list counts as a risk.
Do not change the contract file.
```

**A human must check:** Which clients are outside this repository: phone apps, partners? AI cannot see them.
The full step, with code

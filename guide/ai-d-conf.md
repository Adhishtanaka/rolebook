### 3. Source control and configuration
**AI helps:** AI makes the table of settings from the code and finds values that are written in the code.
**Typical trap:** AI adds a “safe” default, and production runs with a test value.

**Example prompt**

```
Find every setting that the code reads. Table: name, used where,
needed or optional, secret or not. Report missing settings in
.env.example. The app must stop at start if one is missing:
no default for production values.
```

**A human must check:** Settings are reviewed like code. No secret values in the prompt.
The full step, with code

### 4. CI and artifacts
**AI helps:** AI writes pipeline files, finds the first real error in a long log, and makes the pipeline faster.
**Typical trap:** The build is green because the test step was skipped. See CI/CD and release.
**A human must check:** AI may not remove a check. The same image goes to every environment.
The full step, with code

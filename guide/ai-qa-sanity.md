### 8. Sanity check
**AI helps:** AI reads the fix and lists the neighbours that could also be wrong.
**Typical trap:** AI says it checked, but it only read the code.

**Example prompt**

```
Here is the bug report and the diff of the fix.
List 5 neighbour cases to try by hand on staging, most risky
first. For each: exact input and expected result.
```

**A human must check:** A person repeats the original steps on staging. “The tests pass” is not the same thing.
The full step, with code

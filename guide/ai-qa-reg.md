### 9. Regression tests
**AI helps:** AI finds which old tests touch the changed code, sorts failures into groups, and finds tests that check the same thing.
**Typical trap:** AI changes the old expected value to make the build green.

**Example prompt**

```
These 3 old tests fail after my change. Do not edit any test.
For each one say: real bug, or did a requirement change?
Show the requirement text. If you find none, say "real bug".
```

**A human must check:** Every change to an **old** test. Ask: which requirement changed? The full set must still run each night.
The full step, with code

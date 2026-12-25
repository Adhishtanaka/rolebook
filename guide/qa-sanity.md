## QA 8. Sanity check
**What:** a short check of **one** changed area. Is it worth testing more?
**When:** after a bug fix or a small change arrives on staging, before the long tests. **Who:** QA, or a developer who did not write the fix.

### How to add it

1. Read the bug report and the PR.
2. Repeat the exact steps of the bug. Is it gone?
3. Try 3 to 5 neighbours: similar data, the next screen, the opposite case.
4. Write the result in the ticket: what, where, which version.

### Example

**Comment in ticket BUG-142**

```
SANITY CHECK   staging, version 7ac91fe, 12 minutes, Mina
Original bug   28 to 30 March, Lake View            2 nights, 240.00   OK
Neighbour 1    27 to 29 March (ends on the change)  2 nights, 240.00   OK
Neighbour 2    24 to 26 October (clocks go back)    2 nights, 240.00   OK
Neighbour 3    Room in Colombo (no clock change)    2 nights           OK
Neighbour 4    Confirmation email shows 2 nights                       OK
RESULT         Good. Regression can start.
```

### Problems and fixes

| Problem | Fix |
|---|---|
| The tester checks only the exact case from the report | Always try neighbours. The brother of the bug is near |
| Sanity is used in place of regression | It is only the first door. The old tests must still run |
| Tested on the wrong version | Write the version in the ticket |

### Done when
- The original steps now work
- At least 3 neighbours were tried
- The result is in the ticket, with the version

AI-STEP: ai-qa-sanity

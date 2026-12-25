## How every migration works
**What:** a migration moves a live system from an old shape to a new shape. The users should not notice.
**Why it is hard:** for some time, old and new exist **together**. Most migration problems come from forgetting this.

### The five rules

1. **Old and new must both work** during the change.
2. **One step per deploy.** Each step can be undone alone.
3. **Copy, compare, switch, wait, delete.** In this order.
4. **Practise** on a copy with realistic size, and measure the time.
5. **Delete last**, and late. The delete is the only step you cannot undo.

| Type | Example | Section |
|---|---|---|
| Database schema | Change a column | M1 |
| Data | Text list into a real table | M2 |
| API | v1 to v2 | M3 |
| Framework, library, runtime | Node 24 to 26 | M4 |
| Server or cloud | Old server to new cloud | M5 |

### Testing a migration
A migration must not change what users see. So the regression suite runs **without edits**, on the old shape and on the new one. Add a golden comparison of real answers, and for data also counts and checksums. A migration that needs changed tests is not only a migration: it also changes behaviour. Split it.

### Migration plan: one page before you start

**docs/migrations/template.md**

```
WHAT       From ... to ...
WHY NOW    ...
STEPS      1 ... (undo: ...)   2 ... (undo: ...)
SIZE       Rows, GB, clients, time measured on staging
CHECK      How we prove old = new
STOP IF    Errors > ..., lag > ..., time > ...
NO WAY BACK AFTER STEP  ...
WHO, WHEN  Lead, helper, quiet hour, who to tell
```

AI-STEP: ai-migrations

## Step 11 CI/CD and release

### Before AI
Tests ran on a server. Releases were big, rare and stressful. Before holidays, many companies stopped all changes (“code freeze”).

### With AI
More code arrives, so the automatic checks must be stronger. AI can estimate risk and explain a failed build. The release itself stays a fixed script, with small steps and a quick way back.

### Example: room booking app

**Example prompt**

```
The CI build failed. The log is in ci.log.
1. Find the FIRST real error, not the last line.
2. Say if the cause is: my change, an unstable test, or
   the CI machine. Show the log line that proves it.
3. Suggest the smallest fix.

Do not skip a test, increase a timeout or add a retry
without asking me.
```

A simple safe release order. This part is normal scripts, not AI.

**Example**

```
1. lint + types + tests + security scan   (must pass)
2. build once, use the same build everywhere
3. deploy to staging, run one real test booking
4. a person clicks "approve"
5. deploy with the new feature OFF (feature flag)
6. turn it ON for staff, then 10%, then everyone
7. watch errors and bookings for 30 minutes
8. bad numbers? turn the flag OFF first, then investigate
```

#### A human must check
- Can AI change the CI file or skip checks? Protect these files and the main branch.
- Have you tested the rollback, not only written it?
- Does a person approve production?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI makes the build green by removing the check. | Protect CI files. Look first at changes to tests and workflows. |
| A risk score is treated as the truth. | Use fixed rules too: payment, login and migrations are always high risk. |
| Many small AI changes go out together, and nobody knows which one broke it. | Release one change at a time, with a flag. |

### Checklist
- Main branch protected
- Same build in staging and production
- Feature flag for risky work
- Rollback tested

The full step without AI, with real code

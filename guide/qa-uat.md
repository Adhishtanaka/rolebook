## QA 11. User acceptance testing (UAT)
**What:** real users or the business owner check that the feature solves **their** problem.
**When:** at the end, on staging, before the release. **Who:** hosts, guests, the product owner. Not the developers.
QA asks "is it built correctly?". UAT asks "is it the correct thing?".

### How to add it

1. Choose 2 to 5 real users. For RoomBook: two hosts and one guest.
2. Give them **tasks**, not steps. "A guest is ill and wants to cancel. Do it."
3. Prepare test accounts and data that look real.
4. Watch and stay quiet. Write where they stop or ask.
5. Sort the results: must fix, later, not a problem.
6. The product owner says yes or no in writing.

### Example

| Task | Expected | Host Ana | Host Ravi | Result |
|---|---|---|---|---|
| Cancel a booking 10 days before | Full refund shown before you confirm | OK | OK | Pass |
| Cancel 2 days before | 50% shown | OK | "Why 50%? Where is the rule?" | **Must fix:** show the rule |
| Find the cancelled booking later | In the list, marked "Cancelled" | Looked for 40 seconds | OK | Later: add a filter |

**UAT sign-off**

```
FEATURE   Cancel a booking, staging version 7ac91fe, 14 April
RESULT    Accepted, if the refund rule is shown on the page (BUG-164)
BY        Product owner, after sessions with 2 hosts
```

### In the pipeline
UAT is a person, not a script. But the pipeline can wait for them: in GitHub, the environment `production` can require an approval. The approver looks at the UAT note first.

### Problems and fixes

| Problem | Fix |
|---|---|
| UAT is the first time a user sees the feature, and they hate it | Show drawings in stage 7 and a demo in the middle |
| Users find simple bugs, and trust goes down | Start UAT only after smoke, sanity and regression are green |
| "Looks nice" and no real check | Give tasks with a clear result |

### Done when
- Real users finished the tasks
- All "must fix" points are repaired
- A written yes from the business side exists

AI-STEP: ai-qa-uat

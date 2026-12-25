## DevOps 6. Release windows and approvals
**What:** who says yes, when, and with which proof.
**Continuous delivery** means that every good version is **ready** for release and a person can press the button. **Continuous deployment** means that every good version goes out **without** a button. Both need the same strong checks.

### Example: RoomBook rules

| Change | Approval | When |
|---|---|---|
| Text, small fix, behind a flag | Green pipeline + 1 review | Any working hour |
| Payment, login, permissions | + QA sign-off | Monday to Thursday, 09:00 to 15:00 |
| Database step with no way back | + backup check, + second developer | Quiet hour, with two people |
| Emergency fix | On-call person + 1 reviewer | Any time |
| Holidays, big sales | Only emergency fixes |  |

In GitHub, set this on the environment `production`: required reviewers and allowed branches. The job then waits. The file needs only one line: `environment: production`.

**Release note, written by the pipeline and corrected by a person**

```
Release 2.4 (7ac91fe), 15 April 10:00
NEW      Guests can cancel a booking (flag: cancel-booking, now 5%)
FIXED    BUG-142 night count over a clock change
         BUG-157 same email in big letters
CHANGED  Database: 004 (new index). No downtime
WATCH    Dashboard "Bookings", refund errors
UNDO     Flag off, or: deploy.sh rollback production
```

### Problems and fixes

| Problem | Fix |
|---|---|
| The approver clicks yes without looking | Show the test results, the risk and the way back in the request |
| Approval takes 3 days, so releases become big and risky | Small changes with a flag need no extra approval |
| Someone deploys from a laptop | Only the pipeline has the rights |

### Done when
- The rules fit on half a page
- You can see who approved which version

AI-STEP: ai-d-rel

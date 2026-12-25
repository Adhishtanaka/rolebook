## QA 18. Release sign-off
**What:** a short decision: go, or not yet. It is based on facts, not on feelings.
**When:** before a big release. Small releases with green tests, a flag and a canary do not need a meeting. **Who:** product owner, QA and a developer.

### How to add it

1. Copy the sheet below into the release ticket.
2. Fill it with links to results.
3. Known bugs are written down, with a reason why they are acceptable.
4. One named person says go. The pipeline waits for this approval.

### Example

**Release 2.4 sign-off**

```
VERSION       7ac91fe  (the same image was tested on staging)
CI            green: unit, integration, API, E2E, scans
REGRESSION    full night run green, 14 April
SANITY        BUG-142 and BUG-157 checked
EXPLORATORY   1 session, 2 bugs found and fixed
UAT           accepted by the product owner
PERFORMANCE   p95 of search 210 ms (limit 300)
OPEN BUGS     BUG-170 (SEV4): wrong space in email footer. Accepted, fix next week
MIGRATION     004 ran on staging in 3 s. Old app works with it
WAY BACK      flag "cancel-booking" off, or previous image. Tested on 10 April
WATCH         Sam, first 2 hours: errors, refunds, bookings per hour
DECISION      GO, 15 April 10:00, Mina
```

| Situation | Decision |
|---|---|
| Open SEV1 or SEV2 | No go |
| SEV3 with a way around it | Product owner decides, in writing |
| Tests did not run | No go. "Not tested" is not "passed" |
| It is Friday at 17:00 | Wait until Monday, except for an urgent fix |

### "Can we skip the tests? The campaign is tomorrow"
The video has a good answer for this moment. Do not just say yes, and do not just say no. Say what is possible and what the risk is. In our words:
"I cannot skip the review and the staging tests safely. I can mark it as urgent and start now. If all is green, it goes out this afternoon. If we skip and booking breaks during the campaign, that is worse for all of us."
Say it in the ticket or the team channel, not in a private chat. The lead makes the final decision.

### Problems and fixes

| Problem | Fix |
|---|---|
| Sign-off is a list of ticks without a look | Each line has a link or a number |
| The tested version is not the released version | Compare the commit or the image digest |
| Everybody approved, so nobody feels responsible | One name for the decision |

### Done when
- Each line has proof
- Known bugs are accepted in writing
- The way back was tried
- One person said go

AI-STEP: ai-qa-signoff

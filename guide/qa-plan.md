## QA 1. Test plan
**What:** one page that says what you will test, how, where, and when you are finished.
**When:** when the requirement is ready, before the code. **Who:** QA writes it, the developer and product owner read it. Alone? You write it in 15 minutes.

### How to add it to the project

1. Make `docs/test-plans/<feature>.md` in the same PR as the design doc.
2. List the risks first. Test the biggest risk the most.
3. Choose the test types from the QA map. Write why you skip one.
4. Write **entry criteria** (when can testing start) and **exit criteria** (when is it finished).
5. The PR template links to the plan.

### Example

**docs/test-plans/cancel-booking.md**

```
FEATURE    Cancel a booking (REQ-12 to REQ-15)
IN SCOPE   Cancel by guest, refund amount, dates free again, email
NOT NOW    Cancel by host, partial refund by hand

RISKS      1. Money: refund wrong or sent twice           -> unit + integration, most effort
           2. Someone cancels another guest's booking      -> security test
           3. Old phone app does not know "cancelled"      -> API contract test, old app by hand
           4. Payment provider is down                     -> integration with a fake provider

TYPES      Unit, integration, API, 1 E2E, security, exploratory 60 min, UAT with 2 hosts
SKIP       Load test: cancel is rare. We expect under 1 per minute.
WHERE      CI database, then staging with the provider in test mode
START IF   Code is merged, flag is on for testers, smoke test is green
DONE IF    All test cases pass, no open SEV1 or SEV2 bug, UAT signed
WHO, WHEN  Mina (QA), 2 days
```

### Problems and fixes

| Problem | Fix |
|---|---|
| The plan is 20 pages and nobody reads it | One page. Risks at the top |
| Everything has the same importance | Order by "how bad" and "how likely". Test money and permissions first |
| "Finished" means "no more time" | Write the exit criteria before you start |

### Done when
- Risks are in order
- In scope and not in scope are clear
- Start and finish rules are written

AI-STEP: ai-qa-plan

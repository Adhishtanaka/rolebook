## QA 2. Test cases
**What:** a table of exact inputs and exact expected results.
**When:** before or during coding. **Who:** QA starts it, developers add cases from the code.

### How to find good cases

1. **Take the requirement.** Each sentence gives at least one case. In the video, a ticket for email validation has acceptance criteria, and they are the first list of cases.
2. **Groups.** Refund has three groups: 7+ days, 1 to 6 days, 0 days. Test one value from each.
3. **Borders.** Most mistakes are at the border: 7, 6, 1, 0.
4. **Wrong input.** Empty, too long, letters in a number, a date in the past.
5. **State.** Try to cancel a pending, a confirmed, a cancelled and an expired booking.
6. **Twice and together.** Double click. Two people at the same time.
7. **Not allowed.** Not signed in. Another user.
8. **Outside world.** Payment is slow, fails, or answers twice.

### Example

| ID | Requirement | Start state | Do | Expected | Type | Automated? |
|---|---|---|---|---|---|---|
| TC-31 | REQ-13 | Total 99.99, 7 days before | Cancel | Refund 99.99 | Unit | Yes |
| TC-32 | REQ-13 | Total 99.99, 6 days before | Cancel | Refund 49.99 | Unit | Yes |
| TC-33 | REQ-13 | Total 99.99, check-in today | Cancel | Refund 0 | Unit | Yes |
| TC-34 | REQ-15 | Confirmed | Cancel twice at the same time | One refund, same answer | Integration | Yes |
| TC-35 | REQ-12 | Booking of another guest | Cancel | 404, nothing changed | Security | Yes |
| TC-36 | REQ-14 | Just cancelled | Book the same dates | 201 | Integration | Yes |
| TC-37 | UC-6 5a | Provider is down | Cancel | Cancelled, refund waits, sent later | Integration | Yes |
| TC-38 | UC-6 | Old phone app, version 1.2 | Open a cancelled booking | No crash | By hand | No |
| TC-39 | UC-6 6 | Confirmed | Cancel, read the email | Text is clear, amount is correct | By hand | No |

A good case has one start state, one action and one result that you can check. "Check that cancel works" is not a test case.

### In the pipeline
Use the ID in the test name, for example `test('TC-34 REQ-15: ...')`. Then a red test in CI tells you which requirement is broken.

### Problems and fixes

| Problem | Fix |
|---|---|
| Only good input is tested | For each good case write two bad ones |
| Expected result is copied from what the app does today | Take it from the requirement. If they are different, you found a bug or a bad requirement |
| 500 cases by hand before each release | Automate what is repeated. Keep by hand what needs eyes and judgement |

### Done when
- Each requirement has a case
- Borders, twice, together and not allowed are covered
- Each case is marked: automated or by hand

AI-STEP: ai-qa-cases

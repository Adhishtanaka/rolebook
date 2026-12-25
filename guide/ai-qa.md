## Testing and QA with AI, step by step
This part goes deeper than step 9. It shows 18 QA steps: what AI can do, the usual trap, a prompt, and what a person must check. Company examples are in step 9. The advice here is general practice, not one company’s method.

### The most important lesson: green tests can agree with a wrong idea
The video “I Bet Nobody Explained Real Developer Life in IT Like This”, Cloud X Berry shows this example. A ticket says: check the email address at registration, and old customers must continue to work. An AI agent writes the code and the tests. All tests are green. But there are two mistakes:

1. The pattern refuses real addresses with a plus sign, like `name+news@…`. The tests did not try one, because **the same wrong idea wrote the code and the tests**.
2. The check is in the shared “save customer” code. So an old customer with such an address can no longer change their profile. The ticket did not allow that.
No test was red. A person who reads the change next to the ticket can find both. The same in our booking app:

**Example prompt**

```
Review this change against the ticket, not against its tests.
1. Copy each acceptance rule. Show the line that does it.
2. Which OTHER screens or jobs use the changed function?
3. Write 5 real inputs that the tests did not try:
   name+news@test.example, ANA@test.example, ...
4. Which rule has no test?
You did not write this code. Be critical.
```

**A human must check:** Use one chat to write and a **new** chat to review. Then read the ticket and the change yourself. Add your own strange input. The video also makes this point: AI can make dozens of test cases in seconds, but a tester must still decide if the important ones are there.

### Who does what

| Work | AI | Person |
|---|---|---|
| Ideas for cases | Many, fast | Choose the important ones, add local knowledge |
| Expected result | May copy it from the code. Do not allow this | Comes from the requirement |
| Writing test code | Very good | Sees it red once |
| Old test is red | Explains why | Decides: bug, or new rule |
| Strange behaviour, bad text, confusion | Weak | Very good |
| Go or not go | Collects the facts | One named person decides |

### How the regression suite grows when you use AI
- **New bug:** AI writes a failing test with the bug number. You see it red. Then AI fixes the code. The test stays forever.
- **New feature:** run the old tests before AI starts, and again after. AI adds new tests, but it may not edit old ones without asking.
- **Migration:** the old tests must pass without edits. If AI wants to change them, stop: the behaviour changed.

**Example prompt**

```
Rules for AGENTS.md
- Never edit or delete an existing test without asking me.
- No fix without a test. Put the bug number in the test name.
- Do not skip tests, add retries or raise time limits.
- At the end, print: tests before, tests after, tests changed.
```

### 1. Test plan
**AI helps:** AI reads the requirement and lists risks, missing answers and test types in minutes.
**Typical trap:** A long plan where everything is important. Limit it to one page.

**Example prompt**

```
Read docs/requirements.md (REQ-12 to REQ-15).
Write a one-page test plan for "cancel a booking":
risks in order, test type for each risk, what we skip and why,
start rule, finish rule. List questions you cannot answer.
```

**A human must check:** The order of the risks. AI does not know that your hotel lost money on refunds last year. You decide what is not tested.
The full step, with code

### 2. Test cases
**AI helps:** AI makes dozens of cases quickly: borders, wrong input, two users at the same time.
**Typical trap:** 100 cases, but the one that costs money is missing.

**Example prompt**

```
Make a table of test cases for the refund rule:
100% at 7+ days, 50% at 1 to 6 days, 0% on the day.
Columns: ID, requirement, start state, action, expected result.
Include borders, half cents, time zones, double click, wrong user.
Mark each case where the requirement is NOT clear. Do not guess.
```

**A human must check:** Take the expected result from the requirement. Are the important cases there? Delete cases that test the same thing twice.
The full step, with code

### 3. Unit tests
**AI helps:** AI writes the test table and a rule that must always be true. It can also break the code on purpose, to see if the tests notice.
**Typical trap:** **The same wrong idea is in the code and in the test.** See the email example above.

**Example prompt**

```
Write unit tests for refundCents from the rule in
docs/requirements.md. Do NOT open src/cancel.ts first.
Then change >= to > in the code, run the tests, show me which
one fails, and put the code back.
```

**A human must check:** See each test red once. Read the expected values yourself.
The full step, with code

### 4. Integration tests
**AI helps:** AI writes the setup code and helper functions, and suggests race conditions.
**Typical trap:** AI replaces the database with a fake because that is easier.

**Example prompt**

```
Write an integration test: two guests book the same room at
the same moment. Use the real PostgreSQL from DATABASE_URL and
the helpers in test/factory.ts. No mocks. Check the rows in the
table, not only the return value.
```

**A human must check:** Is it a real database with the real migrations? Does the test check what was saved?
The full step, with code

### 5. API and contract tests
**AI helps:** AI writes one test for each error answer, and explains the differences between two OpenAPI files.
**Typical trap:** AI “cleans up” a field name and updates the test too. All is green, and old phone apps crash.

**Example prompt**

```
Compare openapi.yaml on this branch with main.
List every change: safe or breaking for an OLD client, and why.
A new value in a status list counts as a risk.
Do not change the contract file.
```

**A human must check:** Which clients are outside this repository: phone apps, partners? AI cannot see them.
The full step, with code

### 6. End-to-end tests
**AI helps:** AI can use a browser, write Playwright tests and suggest a repair when a button has a new name.
**Typical trap:** “Self-healing” tests that are always green.

**Example prompt**

```
Write a Playwright test: the card is refused, the guest sees a
clear message, keeps the room, and can try again.
Find elements by role, label or text only. No sleep().
Run it 5 times and show the 5 results.
```

**A human must check:** Does the repair hide a real bug? If a button disappeared, that may be the bug.
The full step, with code

### 7. Smoke tests
**AI helps:** AI writes the small script and explains a failure from the logs.
**Typical trap:** An AI agent that “tests” production and makes real bookings.

**Example prompt**

```
Write scripts/smoke.sh for our app: version is the new one,
search answers 200, booking without login answers 401.
Read-only, under 1 minute, exit 1 on the first failure.
```

**A human must check:** The script is read-only in production. The rollback starts from a fixed rule, not from an AI opinion.
The full step, with code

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

### 10. Exploratory testing
**AI helps:** AI gives ideas and turns your notes into clear tickets.
**Typical trap:** You only try the AI ideas. Then you find only what is easy to imagine.

**Example prompt**

```
I will explore "cancel booking" for 60 minutes.
Give me 15 unusual ideas: interruptions, two devices, midnight,
slow network, strange text, wrong order. One line each.
```

**A human must check:** A person explores. Surprise, confusion and “this feels wrong” come from people.
The full step, with code

### 11. User acceptance (UAT)
**AI helps:** AI writes simple tasks for users and groups their comments.
**Typical trap:** “AI users” replace real users. They are polite and never lost.

**Example prompt**

```
Write 5 short UAT tasks for a hotel receptionist who does not
know our app. Give a goal, not the steps. Add what I should
watch. Use simple English.
```

**A human must check:** Real hosts and guests must do the tasks. The business owner says yes.
The full step, with code

### 12. Performance tests
**AI helps:** AI writes the k6 script and explains a slow query plan.
**Typical trap:** AI adds five indexes. Reading is faster, and every booking is slower.

**Example prompt**

```
Here is EXPLAIN (ANALYZE, BUFFERS) for our search query.
Explain in simple words where the time goes. Suggest ONE change,
what it costs for writes, and how I measure if it helped.
```

**A human must check:** Is the traffic realistic? Measure before and after the index that AI suggests.
The full step, with code

### 13. Security tests
**AI helps:** AI writes “wrong user” tests for each route and explains scanner results.
**Typical trap:** AI says “no problems found”, and you stop looking.

**Example prompt**

```
List every API route. For each: who may call it, by our rules in
docs/requirements.md? Then write tests: no login -> 401,
wrong user -> 404 and nothing changed in the database.
If a rule is missing, ask me.
```

**A human must check:** Permission rules come from you. A person reviews login, payment and admin code. Test only systems that you own.
The full step, with code

### 14. Accessibility
**AI helps:** AI finds missing labels, writes axe tests and suggests better HTML.
**Typical trap:** Extra ARIA code that makes the page worse than a simple `<button>`.

**Example prompt**

```
Check this booking form for keyboard and screen reader use.
Prefer normal HTML elements over ARIA. For each problem: who is
blocked, and the smallest fix.
```

**A human must check:** Use the page with the keyboard only, and with a screen reader. Read the picture descriptions.
The full step, with code

### 15. Test data
**AI helps:** AI makes many invented guests with long names, emoji and rare cases.
**Typical trap:** A copy of production is pasted into a chat to “make similar data”.

**Example prompt**

```
Write a SQL seed for staging: 100 hosts, 10,000 rooms, bookings in
every status, 3 time zones. Invented names only, emails end with
@test.example. Same result on each run.
```

**A human must check:** No real personal data goes into the prompt. Check that totals and dates are possible.
The full step, with code

### 16. Test environments
**AI helps:** AI compares two setting files and explains why staging and production are different.
**Typical trap:** The agent has one key that works everywhere.

**Example prompt**

```
Compare these two lists of setting NAMES (no values): staging and
production. What is missing on one side? What could make a test
pass on staging and fail in production?
```

**A human must check:** AI gets staging access only. Send it setting names, never secret values.
The full step, with code

### 17. Bug reports
**AI helps:** AI turns messy notes into a clear report, finds similar tickets and suggests a severity.
**Typical trap:** A beautiful report about a bug that does not exist.

**Example prompt**

```
Turn my notes into a bug report: version, steps, expected, real
result, proof. Do not add anything that is not in my notes.
List what is missing. Then search for similar open tickets.
```

**A human must check:** Can you repeat it? Remove names, emails and passwords first. A person decides the severity.
The full step, with code

### 18. Release sign-off
**AI helps:** AI collects the results and writes a draft of the release sheet with links.
**Typical trap:** A summary says “all good”, but the night run did not start.

**Example prompt**

```
Fill the sign-off sheet for version 7ac91fe. Each line needs a
link to the result FOR THIS VERSION. No link? Write "NOT TESTED".
Do not write go or no go. I decide.
```

**A human must check:** A named person opens the links and says go. “Not tested” is never “passed”.
The full step, with code

### Checklist
- Expected results come from requirements
- Writer and reviewer are not the same chat
- Each new test was seen red
- Changes to old tests were approved by a person
- A person explored the feature for one hour
- A named person said go

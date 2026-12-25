## The QA map: every test step in order
**What:** QA (quality assurance) is all the work that answers one question: **is this good enough for real users?** Running tests is one part. The other parts are planning, trying strange things, reporting bugs, and deciding to release or not.
**Why:** one kind of test can never find everything. Each kind looks for a different kind of mistake.
FIGURE: qa-1 | QA steps for one change

**One change on its way to users. Blue boxes run by machine. Yellow boxes need a person.**

| Step | Question | Who | When | Time (example) |
|---|---|---|---|---|
| Test plan | What will we test, and what not? | QA + developer | Before coding | 30 min per feature |
| Test cases | What exact input gives what exact result? | QA, developer adds | Before coding | 1 hour per feature |
| Unit | Is this one rule correct? | Developer | Every save | Seconds |
| Integration | Do code and database work together? | Developer | Every PR | 1 min |
| API / contract | Is the answer correct, and did we break a client? | Developer | Every PR | 1 min |
| End-to-end | Can a user finish the job in a browser? | Developer or QA | Every PR | 5 min |
| Smoke | Is the new version alive? | Pipeline | After **every** deploy | 1 min |
| Sanity | Does this one fix really work? | QA | After a small fix | 5 to 15 min |
| Regression | Do **old** things still work? | Pipeline | Every PR, full set at night | 5 to 60 min |
| Exploratory | What did nobody think of? | QA, a person | On staging | 60 min |
| UAT | Is this what the business wanted? | Host, product owner | Before release | Half a day |
| Performance | Is it fast with many users? | Developer | Weekly, before big releases | 30 min |
| Security | Can someone do forbidden things? | Developer + security | Every PR, deep check sometimes | 5 min |
| Accessibility | Can everybody use it? | Developer + QA | Every new screen | 15 min |
| Sign-off | Do we release? | Product + QA + developer | Before release | 10 min |

### Smoke, sanity and regression are often mixed up

|  | Smoke | Sanity | Regression |
|---|---|---|---|
| Looks at | The most important things, very quickly | One changed area | Everything that worked before |
| Wide or deep | Wide, not deep | Narrow, a bit deeper | Wide and deep |
| Example | Site opens, search answers, login is required | 28 to 30 March now costs 2 nights, and so do 3 other dates | All booking, search, cancel and payment tests |
| If it fails | Roll back now | Send the fix back to the developer | Do not merge |

Different companies use these words in different ways. Agree on the meaning in your team.
**Source of some ideas here.** We used ideas from the video "I Bet Nobody Explained Real Developer Life in IT Like This" by Cloud X Berry. Each place says so. The video explains the daily work of developers and QA. It does not teach regression, sanity, UAT or exploratory testing in detail, so those parts are general industry practice.

AI-STEP: ai-qa

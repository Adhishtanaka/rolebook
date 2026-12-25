## QA 10. Exploratory testing
**What:** a person uses the app with a goal but without a script. They learn, get ideas and try strange things.
**Why:** automated tests check what you **expected**. People find what nobody expected.
**When:** on staging, when a feature is complete. **Who:** QA is best. Any curious person who did not write the code can do it.

### How to add it

1. Write a **charter**: one sentence with the area and the risk.
2. Take 60 minutes without interruptions. Write notes and take screenshots.
3. Use ideas from the list below.
4. After the session: bugs become tickets, and good ideas become automated tests.

### Example

**docs/qa/session-2026-04-10-cancel.md**

```
CHARTER   Explore cancel, to find ways to get a wrong refund
WHO       Mina, 60 min, staging 7ac91fe, phone and laptop
TRIED     Cancel in two browser tabs                    ok
          Press Back after cancel, then cancel again     ok, same answer
          Cancel at 23:59, confirm at 00:01              BUG-161: page shows 100%, system refunds 50%
          Lose the network while the button is loading   BUG-162: page loads forever
          Very long reason (5,000 letters)               ok, clear error
QUESTIONS Can a host see the reason? Nobody wrote it down.
NEW TESTS TC-40 for BUG-161, TC-41 for BUG-162
```

### Ideas when you do not know what to try

| Idea | RoomBook example |
|---|---|
| Interrupt | Close the tab during payment, then come back |
| Two at once | Same booking on a phone and a laptop |
| Border | 1 night, 365 nights, today, 29 February |
| Strange text | Emoji, Arabic, O'Brien, spaces before an email |
| Slow | Slow 3G in the browser tools |
| Wrong order | Open the payment link before choosing dates |
| Other person | Send your booking link to another user |

### Problems and fixes

| Problem | Fix |
|---|---|
| "I clicked around" and there are no notes | Charter and notes. Without them you cannot repeat a bug |
| It happens only when there is time | Put one hour in the plan of each feature |
| The developer tests their own feature | Swap features with a teammate |

### Done when
- One session for each new feature
- Notes are saved
- Each bug found is a ticket, and later a test

AI-STEP: ai-qa-expl

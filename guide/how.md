## How to use this guide
This guide shows how to build an application with few errors. It goes from the first idea to the day the app is live, and then shows what happens when a bug appears, a new feature is added, or something must be moved (a migration).
**No process gives zero errors.** Strong teams still have bugs. The difference is that they find most bugs early, when they are cheap, and they can undo a bad release in minutes.
FIGURE: how-1 | The whole life of an application. After stage 12 the loop starts again.

**The full life of an app. The order matters: each box catches errors that would cost more in the next box.**

### Four ideas behind every stage

1. **Find errors early.** A wrong rule on paper costs minutes. The same wrong rule in production costs days.
2. **Make small changes.** A 50-line change is easy to review, test and undo. A 5,000-line change is not.
3. **Let machines check.** People forget. A script does not. If a check matters, put it in the pipeline.
4. **Always have a way back.** Before you release, know how you will undo it.

### Where to go

| You want to | Read |
|---|---|
| Build an app from the start | Stages 1 to 13, then 14 to 29 |
| Learn DevOps from the start | The DevOps map, then DevOps in depth |
| Learn every kind of testing, step by step | Testing and QA in depth |
| Know what happens with a bug | Walkthrough A and Walkthrough B |
| Know what happens with a new feature | Walkthrough C |
| Change a database, API, library or server safely | Migrations M1 to M5 |
| Work alone on a small app | Order for a solo developer |
| See how AI changes each step | The second guide: How AI changes each step |

The stages in this guide are general industry practice, not the secret rules of one company. Numbers in the examples (hours, percent, limits) are starting points. Change them for your app.

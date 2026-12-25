## Plan for a solo developer
This plan is general advice, not from one company. Go to the next row only when you reach the goal. If you are slower than the plan, that is fine.

| When | What to do | Goal before you continue |
|---|---|---|
| Week 1 | **Make it safe.** Put the project in git. Protect the main branch. Make one command for lint, types and tests. Set up a backup and restore it once. Give AI no production keys. | You can undo any change in 5 minutes. |
| Week 2 | **Ask and read.** Use AI only to explain code, ask questions about requirements, and list edge cases. Write the short instruction file. | You have requirements and the top 10 edge cases. |
| Weeks 3–4 | **Small coding tasks.** One small task at a time: plan, failing test, code, review in a new chat. Write down your time and the bugs. | You can explain every merged line. |
| Weeks 5–6 | **Tests and review.** Let AI write tests from your use cases. Break the code on purpose to check them. Add an AI review and a security scan to each pull request. | A bug that you add on purpose is caught. |
| Weeks 7–8 | **Release and operate.** Staging, feature flags, five alerts or fewer. Practise one rollback and one false incident, with AI on read-only access. | Rollback works and takes under 10 minutes. |
| Month 3 | **Bigger work.** Try one migration or one bigger feature in small steps. Try an agent that works alone, on an isolated machine, with low-risk tasks only. | Few reverts, and you are not tired of reviewing. |

### How much freedom to give AI
- **Always OK:** explain code, list edge cases, draft documents, write tests on your computer.
- **OK with review:** code changes, database migrations on a copy, infrastructure plans.
- **Only a person:** production deploys, deleting data, payments, user permissions, messages to customers.

### Write down four numbers each week

1. Hours from starting a task to working in production.
2. Changes that you had to undo or fix within 7 days.
3. Hours spent on review.
4. Money spent on AI tools.
If number 2 goes up, make tasks smaller and improve tests before you use more AI.

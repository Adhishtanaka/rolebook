---
name: 21-database-migrations-in-the-pipeline
description: "Step 21 of the Role Book, Database migrations in the pipeline: delivers Migration files and a way back."
---

# 21. Database migrations in the pipeline

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:tech-lead`, `rolebook:qa-engineer`, `rolebook:devops-engineer`

- Developer (leads): Write the migration in small safe steps and test it.
- Tech lead: Review the plan for locks and data loss.
- DevOps engineer: Back up, run it in the pipeline, watch the database.
- QA engineer: Run regression tests before and after.

## Input, and who to ask
- ER change: Tech lead
- current data size: DevOps engineer
- feature design: Developer

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Developer: the steps
- Tech lead: approve risk
- DevOps engineer: when to run

## Think about
- Will it lock a large table?
- Do old and new code both work?
- Can data be lost?

## Deliverable: Migration files and a way back
- [ ] migration files
- [ ] order of steps
- [ ] way back
- [ ] backup proof

Accepted when: Old and new code both work during the change

Example: Add cancelled_at first; use it later.

Usual files: `docs/migrations.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s21.md
- ${CLAUDE_PLUGIN_ROOT}/guide/mig.md
- ${CLAUDE_PLUGIN_ROOT}/guide/m1.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-migrations.md

## In a factory run
The step id is `migrations`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context migrations
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate migrations decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate migrations review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
CD and release strategies (step `release`, skill `rolebook:22-cd-and-release-strategies`)

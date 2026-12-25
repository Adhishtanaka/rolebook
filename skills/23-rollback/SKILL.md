---
name: 23-rollback
description: "Step 23 of the Role Book, Rollback: delivers Tested rollback steps."
---

# 23. Rollback

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:tech-lead`, `rolebook:developer`

- DevOps engineer (leads): Keep old builds ready and practise the rollback.
- Developer: Make changes backward compatible.
- Tech lead: Decide: roll back or fix forward.

## Input, and who to ask
- previous build: DevOps engineer
- migration plan: Developer

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Tech lead: roll back or fix forward
- DevOps engineer: execute

## Think about
- Is the database still compatible?
- How long does it take?
- What data was written meanwhile?

## Deliverable: Tested rollback steps
- [ ] rollback steps
- [ ] drill result

Accepted when: The team has practised it

Example: Put back the last good image, or turn the flag off.

Usual files: `docs/runbooks/rollback.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s23.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-cicd.md

## In a factory run
The step id is `rollback`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context rollback
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate rollback decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate rollback review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Monitoring: metrics, logs, traces (step `monitoring`, skill `rolebook:24-monitoring`)

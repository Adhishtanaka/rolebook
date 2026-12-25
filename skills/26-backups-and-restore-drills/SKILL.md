---
name: 26-backups-and-restore-drills
description: "Step 26 of the Role Book, Backups and restore drills: delivers Backups and a restore record."
---

# 26. Backups and restore drills

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:security`

- DevOps engineer (leads): Automate backups and run restore drills.
- Developer: Check the restored data makes sense.
- Security (shared): Check backups are encrypted and access is limited.

## Input, and who to ask
- data model: Tech lead
- how much loss is acceptable: Product manager

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Product manager: acceptable loss and downtime
- DevOps engineer: method

## Think about
- How many minutes of data may we lose?
- Has a restore ever worked?
- Can one mistake delete backups too?

## Deliverable: Backups and a restore record
- [ ] backup schedule
- [ ] restore steps
- [ ] drill record

Accepted when: A restore was tested recently

Example: Restore last night's backup to a test database each month.

Usual files: `docs/runbooks/restore.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s26.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-infra.md

## In a factory run
The step id is `backups`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context backups
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate backups decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate backups review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Incident response (step `incident`, skill `rolebook:27-incident-response`)

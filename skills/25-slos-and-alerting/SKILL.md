---
name: 25-slos-and-alerting
description: "Step 25 of the Role Book, SLOs and alerting: delivers Targets and alerts."
---

# 25. SLOs and alerting

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:product-manager`, `rolebook:tech-lead`, `rolebook:developer`

- DevOps engineer (leads): Create alerts and link each to a runbook.
- Tech lead: Agree the targets.
- Product manager: Agree how much failure users can accept.
- Developer: Help remove noisy alerts.

## Input, and who to ask
- user expectations: Product manager
- current metrics: DevOps engineer

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Tech lead and Product manager: the target
- DevOps engineer: alert rules

## Think about
- Does the user feel this?
- What do I do when it rings?
- Is 99.9% worth its cost?

## Deliverable: Targets and alerts
- [ ] targets
- [ ] error budget
- [ ] alerts
- [ ] runbook links

Accepted when: Every alert has an action

Example: 99.9% of booking requests succeed in 30 days.

Usual files: `docs/slo.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s25.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-run.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-monitoring.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-run.md

## In a factory run
The step id is `alerts`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context alerts
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate alerts decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate alerts review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Backups and restore drills (step `backups`, skill `rolebook:26-backups-and-restore-drills`)

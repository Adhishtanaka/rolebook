---
name: 29-maintenance
description: "Step 29 of the Role Book, Maintenance: delivers Updated, healthy system."
---

# 29. Maintenance

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:product-manager`, `rolebook:tech-lead`, `rolebook:qa-engineer`, `rolebook:devops-engineer`, `rolebook:security`

- Developer (leads): Update libraries, fix bugs, delete old code and flags.
- Tech lead: Keep a list of technical debt.
- DevOps engineer: Patch servers and check cost.
- QA engineer: Keep the regression suite clean.
- Product manager: Balance new features against repair work.
- Security (shared): Watch for new vulnerabilities.

## Input, and who to ask
- bug list: QA engineer
- dependency alerts: Security (shared)
- cost report: DevOps engineer
- user feedback: Product manager

In a factory run, you ask the user.
Fed by: 28. Postmortems
Feeds: nothing

## Who decides what
- Product manager and Tech lead: repair versus features

## Think about
- What is old and risky?
- What is unused?
- What costs more than it is worth?

## Deliverable: Updated, healthy system
- [ ] updated versions
- [ ] fixed bugs
- [ ] removed dead code
- [ ] debt list

Accepted when: Dependencies are recent and bugs are triaged

Example: Monthly library updates.

Usual files: `docs/maintenance.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s29.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-cost.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-docs.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-cost.md

## In a factory run
The step id is `maintenance`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context maintenance
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate maintenance decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate maintenance review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Nothing. This is the last step.

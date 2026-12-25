---
name: 18-environments
description: "Step 18 of the Role Book, Environments: delivers Dev, staging, production."
---

# 18. Environments

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:qa-engineer`

- DevOps engineer (leads): Create and keep the environments alike.
- QA engineer: Own the state of staging and its test data.
- Developer: Test locally before using shared environments.

## Input, and who to ask
- design doc: Tech lead
- budget: Business owner

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- DevOps engineer: environment design
- QA engineer: test data

## Think about
- How close is staging to production?
- Who can touch production?
- Is real personal data copied?

## Deliverable: Dev, staging, production
- [ ] dev, staging, production
- [ ] access rules
- [ ] test data

Accepted when: Staging matches production; no real personal data in tests

Example: Staging uses anonymised booking data.

Usual files: `docs/environments.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s18.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-land.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-env.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-cost.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-infra.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-land.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-env.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-cost.md

## In a factory run
The step id is `environments`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context environments
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate environments decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate environments review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Infrastructure as code (IaC) (step `iac`, skill `rolebook:19-infrastructure-as-code`)

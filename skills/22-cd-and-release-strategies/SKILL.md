---
name: 22-cd-and-release-strategies
description: "Step 22 of the Role Book, CD and release strategies: delivers Deploy pipeline and feature flags."
---

# 22. CD and release strategies

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:product-manager`, `rolebook:developer`, `rolebook:qa-engineer`

- DevOps engineer (leads): Automate deployment, canary and approvals.
- Developer: Put risky code behind a flag and watch your own release.
- QA engineer: Run smoke tests after deploy and give the sign-off.
- Product manager: Decide who gets the feature and when.

## Input, and who to ask
- tested build: DevOps engineer
- sign-off: QA engineer
- release date: Product manager

In a factory run, you ask the user.
Fed by: 16. Build and artifacts
Feeds: 24. Monitoring: metrics, logs, traces

## Who decides what
- DevOps engineer: how to deploy
- QA engineer: go or no-go advice
- Product manager: when and to whom

## Think about
- How many users see a failure first?
- Which number stops the rollout?
- Who is watching?

## Deliverable: Deploy pipeline and feature flags
- [ ] deploy pipeline
- [ ] flags
- [ ] rollout steps
- [ ] stop rules

Accepted when: A release is one repeatable action

Example: Release to 5% of users, then 100%.

Usual files: `.github/workflows/deploy.yml`, `scripts/deploy.sh`, `scripts/smoke.sh`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s22.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-smoke.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-rel.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-devops.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-cicd.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-smoke.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-rel.md

## In a factory run
The step id is `release`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context release
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate release decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate release review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Rollback (step `rollback`, skill `rolebook:23-rollback`)

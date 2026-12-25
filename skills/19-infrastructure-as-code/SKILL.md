---
name: 19-infrastructure-as-code
description: "Step 19 of the Role Book, Infrastructure as code (IaC): delivers Servers described in files."
---

# 19. Infrastructure as code (IaC)

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:tech-lead`, `rolebook:security`

- DevOps engineer (leads): Write the files, review the plan, apply it from the pipeline.
- Tech lead: Approve big or costly changes.
- Security (shared): Check open ports and permissions.

## Input, and who to ask
- environment design: DevOps engineer
- design doc: Tech lead

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- DevOps engineer: resources
- Tech lead: costly changes

## Think about
- What does apply delete?
- Can we rebuild from nothing?
- Which ports are public?

## Deliverable: Servers described in files
- [ ] infrastructure files
- [ ] reviewed plan
- [ ] state storage

Accepted when: An environment can be rebuilt from the repository

Example: Terraform creates the database and servers.

Usual files: `docs/infrastructure.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/running.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s19.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-net.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-land.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-infra.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-net.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-land.md

## In a factory run
The step id is `iac`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context iac
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate iac decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate iac review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Secrets (step `secrets`, skill `rolebook:20-secrets`)

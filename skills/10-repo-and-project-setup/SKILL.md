---
name: 10-repo-and-project-setup
description: "Step 10 of the Role Book, Repo and project setup: delivers Repository that builds and tests."
---

# 10. Repo and project setup

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:developer`, `rolebook:devops-engineer`

- Tech lead (leads): Set structure and branch rules.
- Developer: Add README, scripts and a sample config without secrets.
- DevOps engineer: Add the first pipeline and access rights.

## Input, and who to ask
- approved design: Tech lead
- company standards: Tech lead
- accounts: DevOps engineer

In a factory run, you ask the user.
Fed by: 9. Design review
Feeds: 15. Continuous integration (CI)

## Who decides what
- Tech lead: structure and branch rules
- DevOps engineer: access

## Think about
- Can a new person start alone?
- Are secrets kept out?
- Is it the usual layout for this stack?

## Deliverable: Repository that builds and tests
- [ ] repository
- [ ] README
- [ ] one-command start
- [ ] sample config
- [ ] first pipeline

Accepted when: A new developer can run the app in under an hour (a good target)

Example: git, TypeScript strict, one command to start.

Usual files: `README.md`, `CLAUDE.md`, `.env.example`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s10.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-conf.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-plat.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s21.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-setup.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-conf.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-plat.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-migrations.md

## In a factory run
The step id is `setup`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context setup
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate setup decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate setup review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Coding standards (step `standards`, skill `rolebook:11-coding-standards`)

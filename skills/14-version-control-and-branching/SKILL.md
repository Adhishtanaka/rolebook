---
name: 14-version-control-and-branching
description: "Step 14 of the Role Book, Version control and branching: delivers Protected main branch."
---

# 14. Version control and branching

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:tech-lead`, `rolebook:devops-engineer`

- Developer (leads): Use short branches and clear commit messages.
- Tech lead: Set branch protection and the merge rules.
- DevOps engineer: Manage repository access.

## Input, and who to ask
- repository: Developer
- team size: Tech lead

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Tech lead: branching model

## Think about
- How long do branches live?
- Who may merge?
- How do we make an urgent fix?

## Deliverable: Protected main branch
- [ ] branch rules
- [ ] protected main
- [ ] commit style

Accepted when: Nobody can push straight to main

Example: Branch feature/cancel-booking, merged in 1 to 2 days.

Usual files: `docs/branching.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s14.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-cicd.md

## In a factory run
The step id is `branching`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context branching
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate branching decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate branching review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Continuous integration (CI) (step `ci`, skill `rolebook:15-continuous-integration`)

---
name: 11-coding-standards
description: "Step 11 of the Role Book, Coding standards: delivers Linter and formatter rules."
---

# 11. Coding standards

## Who
- Leads: agent `rolebook:tech-lead`
- Helps: `rolebook:developer`, `rolebook:devops-engineer`

- Tech lead (leads): Agree on a few rules and write them down.
- Developer: Follow them and fix warnings.
- DevOps engineer: Make the pipeline fail when rules are broken.

## Input, and who to ask
- repository: Developer
- team habits: Tech lead

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Tech lead: the rules

## Think about
- Can a machine check it?
- Does the rule prevent a real mistake?

## Deliverable: Linter and formatter rules
- [ ] lint and format config
- [ ] short written rules
- [ ] checks in pipeline

Accepted when: Machines check style, not people

Example: ESLint and a formatter run on every push.

Usual files: `docs/standards.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s11.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-setup.md

## In a factory run
The step id is `standards`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context standards
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate standards decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate standards review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Version control and branching (step `branching`, skill `rolebook:14-version-control-and-branching`)

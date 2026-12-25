---
name: 20-secrets
description: "Step 20 of the Role Book, Secrets: delivers Secrets in a secret manager."
---

# 20. Secrets

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:security`

- DevOps engineer (leads): Store, give access to and rotate secrets.
- Developer: Read secrets from config and never log them.
- Security (shared): Audit access and lead the answer to a leak.

## Input, and who to ask
- list of keys and passwords: Developer
- access rules: Security (shared)

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- Security (shared): policy
- DevOps engineer: tool

## Think about
- What if a secret leaks tonight?
- Who really needs it?
- Can we rotate with no downtime?

## Deliverable: Secrets in a secret manager
- [ ] secret store
- [ ] who can read
- [ ] rotation steps

Accepted when: No secret in code; keys can be changed

Example: Database password read at start, never in git.

Usual files: `docs/secrets.md`
Add to `.factory/model.json`: settings (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s20.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-conf.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-security.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-conf.md

## In a factory run
The step id is `secrets`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context secrets
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate secrets decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate secrets review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Database migrations in the pipeline (step `migrations`, skill `rolebook:21-database-migrations-in-the-pipeline`)

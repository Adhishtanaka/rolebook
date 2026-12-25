---
name: 16-build-and-artifacts
description: "Step 16 of the Role Book, Build and artifacts: delivers One versioned build."
---

# 16. Build and artifacts

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:security`

- DevOps engineer (leads): Build once, version it and store it.
- Developer: Make sure the build does not depend on one laptop.
- Security (shared): Scan dependencies and images.

## Input, and who to ask
- green main branch: DevOps engineer

In a factory run, you ask the user.
Fed by: 15. Continuous integration (CI)
Feeds: 22. CD and release strategies

## Who decides what
- DevOps engineer: versioning and storage

## Think about
- Can we rebuild the same thing?
- Which commit is in production?
- Are dependencies safe?

## Deliverable: One versioned build
- [ ] versioned image
- [ ] dependency list
- [ ] scan result

Accepted when: The same build goes to staging and production

Example: Image roombook-api tagged with the commit ID.

Usual files: `docs/build.md`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s16.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-sec.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-cicd.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-sec.md

## In a factory run
The step id is `artifact`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context artifact
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate artifact decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate artifact review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Environments (step `environments`, skill `rolebook:18-environments`)

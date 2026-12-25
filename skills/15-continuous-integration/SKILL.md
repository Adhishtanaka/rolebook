---
name: 15-continuous-integration
description: "Step 15 of the Role Book, Continuous integration (CI): delivers Pipeline that runs on every push."
---

# 15. Continuous integration (CI)

## Who
- Leads: agent `rolebook:devops-engineer`
- Helps: `rolebook:developer`, `rolebook:qa-engineer`

- DevOps engineer (leads): Build and maintain the pipeline; keep it fast.
- Developer: Fix a red build before doing anything else.
- QA engineer: Remove or fix flaky tests.

## Input, and who to ask
- code on a branch: Developer
- test commands: Developer

In a factory run, you ask the user.
Fed by: 10. Repo and project setup
Feeds: 16. Build and artifacts

## Who decides what
- DevOps engineer: pipeline design
- Tech lead: which checks block a merge

## Think about
- How long does it take?
- Are failures clear?
- Can secrets leak into logs?

## Deliverable: Pipeline that runs on every push
- [ ] pipeline file
- [ ] checks
- [ ] green or red result

Accepted when: A broken build blocks the merge

Example: Lint, type check, test, build.

Usual files: `.github/workflows/ci.yml`, `.factory/checks.json`

## Read
- ${CLAUDE_PLUGIN_ROOT}/guide/s15.md
- ${CLAUDE_PLUGIN_ROOT}/guide/d-sec.md
- ${CLAUDE_PLUGIN_ROOT}/guide/devops.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-cicd.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-d-sec.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-devops.md

## In a factory run
The step id is `ci`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context ci
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate ci decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate ci review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Testing (step `build`, skill `rolebook:12-testing`)

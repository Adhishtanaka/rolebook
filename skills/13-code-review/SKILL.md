---
name: 13-code-review
description: "Step 13 of the Role Book, Code review: delivers Approved pull request."
---

# 13. Code review

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:tech-lead`, `rolebook:qa-engineer`, `rolebook:security`

- Developer (leads): Open small pull requests and explain what and why. Review others quickly.
- Tech lead: Review risky changes: data, money, login.
- QA engineer: Check that the tests cover the change.
- Security (shared): Review login and permission changes.

## Input, and who to ask
- pull request: Developer
- requirement number: Product manager
- test results: DevOps engineer

In a factory run, you ask the user.
Fed by: nothing
Feeds: nothing

## Who decides what
- DEV (reviewer): approve or not
- Tech lead: risky changes

## Think about
- Does it do what the requirement says?
- What breaks for current users?
- Is it too big to review?
- Are errors handled?

## Deliverable: Approved pull request
- [ ] comments
- [ ] fixes
- [ ] approval
- [ ] merged change

Accepted when: At least one other person approved and checks are green

Example: A 150-line pull request: "add create booking".

Usual files: `docs/test-plan.md`, `docs/traceability.md`, `docs/test-report.md`
Add to `.factory/model.json`: slices, tests (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/apis.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/design.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s13.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s12.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-coding.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-plan.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-cases.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-unit.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-int.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-api.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-e2e.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-sec.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-a11y.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-data.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-reg.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-rules.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-review.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-testing.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-plan.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-cases.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-unit.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-int.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-api.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-e2e.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-sec.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-a11y.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-data.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-reg.md

## In a factory run
The step id is `build` (it covers phases 12 and 13; the checklist of the step is both lists together).

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context build
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate build decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate build review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Containers (step `container`, skill `rolebook:17-containers`)

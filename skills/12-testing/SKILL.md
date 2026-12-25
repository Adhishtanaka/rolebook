---
name: 12-testing
description: "Step 12 of the Role Book, Testing: delivers Tests for every requirement."
---

# 12. Testing

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:product-manager`, `rolebook:qa-engineer`, `rolebook:devops-engineer`

- Developer (leads): Write unit and integration tests with the code.
- QA engineer: Own the test plan; write end-to-end, regression and exploratory tests.
- DevOps engineer: Run tests in the pipeline with a real test database.
- Product manager: Do user acceptance testing against the requirements.

## Input, and who to ask
- requirements: Product manager
- use cases: Product manager
- API list: Developer
- threat list: Security (shared)

In a factory run, you ask the user.
Fed by: 2. Requirements
Feeds: nothing

## Who decides what
- QA engineer: test strategy
- Developer: tests for own code
- Product manager: acceptance

## Think about
- Which failure costs most?
- What are the edge values?
- Does the test fail if the code is wrong?
- Is test data realistic?

## Deliverable: Tests for every requirement
- [ ] test plan
- [ ] tests in code
- [ ] test report
- [ ] list of untested parts

Accepted when: All tests pass; each requirement has a test

Example: Two requests for the same night: one 201, one 409.

Usual files: `docs/test-plan.md`, `docs/traceability.md`, `docs/test-report.md`
Add to `.factory/model.json`: slices, tests (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/data.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/apis.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/design.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s12.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s13.md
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
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-testing.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-review.md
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
Code review (step `build`, skill `rolebook:13-code-review`)

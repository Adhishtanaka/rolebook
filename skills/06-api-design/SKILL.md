---
name: 06-api-design
description: "Step 6 of the Role Book, API design: delivers API list with inputs, outputs, errors."
---

# 6. API design

## Who
- Leads: agent `rolebook:developer`
- Helps: `rolebook:ux-designer`, `rolebook:tech-lead`, `rolebook:qa-engineer`

- Developer (leads): Define each endpoint, its fields and errors before coding it.
- Tech lead: Keep names and error shapes the same everywhere.
- QA engineer: Prepare contract tests from the definition.
- UI/UX designer: Check that each screen gets the data it needs.

## Input, and who to ask
- use cases: Product manager
- design doc: Tech lead
- screen needs: UI/UX designer

In a factory run, you ask the user.
Fed by: 4. Data modelling (ER diagram)
Feeds: nothing

## Who decides what
- Developer: endpoint shapes
- Tech lead: conventions and versioning

## Think about
- Who calls this and will old clients break?
- What if it is sent twice?
- What must never be returned?
- Which errors can the user fix?

## Deliverable: API list with inputs, outputs, errors
- [ ] endpoints
- [ ] request and response fields
- [ ] error codes
- [ ] who may call
- [ ] examples

Accepted when: Every error has a status code

Example: POST /bookings returns 201, or 409 if the room is taken.

Usual files: `docs/api.md`, `openapi.yaml`
Add to `.factory/model.json`: endpoints, flows (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/apis.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/code.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s6.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-design.md

## In a factory run
The step id is `api`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context api
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate api decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate api review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
UI design (step `ui`, skill `rolebook:07-ui-design`)

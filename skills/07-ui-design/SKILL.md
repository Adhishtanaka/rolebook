---
name: 07-ui-design
description: "Step 7 of the Role Book, UI design: delivers Screens and clickable prototype."
---

# 7. UI design

## Who
- Leads: agent `rolebook:ux-designer`
- Helps: `rolebook:product-manager`, `rolebook:developer`, `rolebook:qa-engineer`

- UI/UX designer (leads): Draw every screen and state. Test the prototype with a few users.
- Product manager: Confirm the screens solve the problem.
- Developer: Say what is costly to build.
- QA engineer: Check keyboard use and error messages.

## Input, and who to ask
- use cases: Product manager
- user research: UI/UX designer
- API fields: Developer

In a factory run, you ask the user.
Fed by: 3. Use cases
Feeds: nothing

## Who decides what
- UI/UX designer: layout and wording
- Product manager: whether it solves the problem

## Think about
- Phone first or desktop?
- Can it be used by keyboard?
- What does the user see when it fails?
- What is the fewest steps?

## Deliverable: Screens and clickable prototype
- [ ] all screens
- [ ] loading, empty, error states
- [ ] texts
- [ ] prototype
- [ ] a look made for this app
- [ ] search and pages for lists that grow

Accepted when: Loading, empty and error states are drawn

Example: Search screen, room screen, "room just taken" message.

Usual files: `docs/ui.md`, `docs/ui/prototype.json`, `docs/ui/prototype.html`
Add to `.factory/model.json`: screens (format: `${CLAUDE_PLUGIN_ROOT}/skills/factory/references/model.md`)

## Read
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/design.md
- ${CLAUDE_PLUGIN_ROOT}/skills/factory/references/screens.md
- ${CLAUDE_PLUGIN_ROOT}/guide/s7.md
- ${CLAUDE_PLUGIN_ROOT}/guide/qa-a11y.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-ui.md
- ${CLAUDE_PLUGIN_ROOT}/guide/ai-qa-a11y.md

## In a factory run
The step id is `ui`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" context ui
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate ui decide
node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" gate ui review
```

Only the main session runs gates. Only the user approves, in the web page.

## Without a factory run
1. Read the guide files above.
2. Ask the user the decisions, with options and one recommendation.
3. Make the deliverable.
4. Show each checklist line with proof, and what you did not check.
5. The user accepts it. You do not.

## Next
Security and threat modelling (step `threats`, skill `rolebook:08-security-and-threat-modelling`)
